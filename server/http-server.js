const http = require('http');
const process = require('process');

const counts = {
    message: 0,
    like: 0,
    collect: 0
};

function sendEvent(event, data) {
    if (typeof process.send === 'function') {
        process.send({event, data})
    }
}

const server = http.createServer();

server.listen(3002, function() {
    console.log('HTTP Server running');
});

server.on('request', function(req, res) {
    const path = req.url.split('?')[0];

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');

    switch(path) {
        case '/message': 
            counts.message++;
            sendEvent('MessageCount', {count: counts.message});
            break;
        case '/like':
            counts.like++;
            sendEvent('LikeCount', {count: counts.like});
            break;
        case '/collect':
            counts.collect++;
            sendEvent('CollectCount', {count: counts.collect});
            break;
        default:
            res.statusCode = 404;
            res.end('not found');
            return;
    }

    res.statusCode = 200;
    res.end('success');
});