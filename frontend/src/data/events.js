export const categories = [
  { name: 'Concerts', icon: 'music', description: 'Live music' },
  { name: 'Sports', icon: 'sports', description: 'Big match energy' },
  { name: 'Theatre', icon: 'theatre', description: 'Stories on stage' },
  { name: 'Movies', label: 'Entertainment', icon: 'film', description: 'Cinema and more' },
]

export const formatEventDate = (value, options = {}) => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date to be announced'
  return new Intl.DateTimeFormat('en-IN', {
    weekday: options.compact ? undefined : 'short',
    day: 'numeric',
    month: 'short',
    hour: options.compact ? undefined : 'numeric',
    minute: options.compact ? undefined : '2-digit',
  }).format(date)
}

export const formatPrice = (value) => new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
}).format(Number(value))
