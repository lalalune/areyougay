// Use the original game directly so the local and public designs stay identical.
process.env.LOCAL_GAME='1'
process.env.HOST='127.0.0.1'
process.env.PORT=process.env.LOCAL_PORT||'47642'
process.env.PUBLIC_ORIGIN='http://127.0.0.1:'+process.env.PORT
await import('../serve.js')
