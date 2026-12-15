// Playground CLI does not expose a host flag. Keep this development server local.
const net = require('node:net');
const original = net.Server.prototype.listen;
net.Server.prototype.listen = function (...args) {
    if (typeof args[0] === 'number') {
        const port = args.shift();
        if (typeof args[0] === 'string') args.shift();
        return original.call(this, { port, host: '127.0.0.1' }, ...args);
    }
    if (args[0] && typeof args[0] === 'object' && 'port' in args[0]) {
        args[0] = { ...args[0], host: '127.0.0.1' };
    }
    return original.apply(this, args);
};
