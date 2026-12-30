import { startServer } from './server.js';
import { openWheel, noWheel } from './wheel.js';

const PORT = Number(process.env.PORT) || 5220;
const wheel = process.env.WHEEL === 'off' ? noWheel() : openWheel();
const server = startServer(wheel, PORT);

server.on('listening', () => console.log(`http://localhost:${PORT}`));
server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? `Port ${PORT} is already in use` : error.message);
  wheel.close();
  process.exit(1);
});

const quit = () => {
  wheel.close();
  process.exit();
};
process.on('SIGINT', quit);
process.on('SIGTERM', quit);
