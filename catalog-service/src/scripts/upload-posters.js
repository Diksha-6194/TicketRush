require('dotenv').config({ path: require('node:path').resolve(__dirname, '../../../.env') });

const { BlobServiceClient } = require('@azure/storage-blob');
const eventPosters = require('../data/event-posters');

const maxImageBytes = 5 * 1024 * 1024;

if (!process.env.DATABASE_URL) {
    process.env.DB_HOST ||= process.env.POSTGRES_HOST || '127.0.0.1';
    process.env.DB_PORT ||= process.env.POSTGRES_PORT || '5432';
    process.env.DB_NAME ||= process.env.POSTGRES_DB;
    process.env.DB_USER ||= process.env.POSTGRES_USER;
    process.env.DB_PASSWORD ||= process.env.POSTGRES_PASSWORD;
}

async function downloadImage(sourceUrl) {
    const response = await fetch(sourceUrl, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) {
        throw new Error(`Image source returned HTTP ${response.status}`);
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.startsWith('image/')) {
        throw new Error(`Image source returned an unsupported content type: ${contentType || 'missing'}`);
    }

    const contentLength = response.headers.get('content-length');
    if (contentLength && Number(contentLength) > maxImageBytes) {
        throw new Error(`Image size must not exceed ${maxImageBytes} bytes`);
    }

    const image = Buffer.from(await response.arrayBuffer());
    if (image.length === 0 || image.length > maxImageBytes) {
        throw new Error(`Image size must be between 1 byte and ${maxImageBytes} bytes`);
    }

    return { image, contentType };
}

async function main() {
    const connectionString = process.env.AZURE_STORAGE_CONNECTION_STRING;
    if (!connectionString) {
        throw new Error('Set AZURE_STORAGE_CONNECTION_STRING in the root .env before uploading event posters');
    }

    const pool = require('../config/db');
    const containerName = process.env.AZURE_STORAGE_CONTAINER || 'ticketrush-event-posters';
    try {
        const blobService = BlobServiceClient.fromConnectionString(connectionString);
        const container = blobService.getContainerClient(containerName);
        await container.createIfNotExists({ access: 'blob' });
        const properties = await container.getProperties();
        if (properties.blobPublicAccess !== 'blob') {
            throw new Error(
                `Container "${containerName}" must allow anonymous blob reads for website images; ` +
                'the script will not change an existing container access policy'
            );
        }

        const publicBase = new URL(
            process.env.AZURE_STORAGE_PUBLIC_BASE_URL || container.url
        );
        if (publicBase.protocol !== 'https:' || publicBase.search || publicBase.hash) {
            throw new Error('AZURE_STORAGE_PUBLIC_BASE_URL must be an HTTPS URL without query or fragment');
        }

        const uploaded = [];
        for (const poster of eventPosters) {
            const { image, contentType } = await downloadImage(poster.sourceUrl);
            const blob = container.getBlockBlobClient(poster.blobName);
            await blob.uploadData(image, {
                blobHTTPHeaders: {
                    blobContentType: contentType,
                    blobCacheControl: 'public, max-age=31536000, immutable'
                }
            });
            uploaded.push({
                eventId: poster.eventId,
                url: `${publicBase.toString().replace(/\/+$/, '')}/${poster.blobName}`
            });
        }

        const client = await pool.connect();
        let transactionOpen = false;
        try {
            await client.query('BEGIN');
            transactionOpen = true;
            for (const poster of uploaded) {
                const result = await client.query(
                    'UPDATE events SET poster_url = $1, updated_at = NOW() WHERE id = $2',
                    [poster.url, poster.eventId]
                );
                if (result.rowCount !== 1) {
                    throw new Error(`Seed event ${poster.eventId} is missing; run the Catalog seed first`);
                }
            }
            await client.query('COMMIT');
            transactionOpen = false;
        } catch (error) {
            if (transactionOpen) await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }

        console.log(`Uploaded and linked ${uploaded.length} event posters to Azure Blob Storage.`);
    } finally {
        await pool.end();
    }
}

main().catch((error) => {
    console.error('Event poster upload failed:', error.message);
    process.exitCode = 1;
});
