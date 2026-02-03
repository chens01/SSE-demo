const childProcess = require('child_process')
const path = require('path')

// 创建子进程
const httpServer = childProcess.fork(path.join(__dirname, 'http-server.js')); 
const sseServer = childProcess.fork(path.join(__dirname, 'sse-server.js')); 
  
// 监听http服务，更新数量
httpServer.on('message', data => { 
    sseServer.send(data);
});

