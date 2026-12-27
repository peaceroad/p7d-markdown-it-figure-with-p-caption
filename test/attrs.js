import upstream from 'markdown-it-attrs'
import fork from '@peaceroad/markdown-it-attrs'

export default process.argv.includes('--p7d-attrs') ? fork : upstream
