const fs = require('fs'), path = require('path');
const SP = '/tmp/claude-0/-home-user-stadiumgame/08253fb9-b1b6-5389-b246-80d61794e5d5/scratchpad/';
const page = fs.readFileSync(path.join(__dirname, '..', 'faceoff-live.html'), 'utf8');
fs.writeFileSync(SP + 'wrapped.html', `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light}body{margin:0;font:14px system-ui}[hidden]{display:none!important}</style></head><body>${page}</body></html>`);
