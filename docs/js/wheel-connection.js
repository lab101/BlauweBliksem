const RETRY_MS = 1000;

// Live wheel data from the local server (npm start). Status: 'ready' | 'missing' | 'busy' | 'offline'.
class WheelConnection {
  constructor(onStatus = () => {}) {
    this.status = 'offline';
    this.input = null;
    this.onStatus = onStatus;
    // Other hosts only serve the static page
    if (['localhost', '127.0.0.1'].includes(location.hostname)) this.connect();
  }

  setStatus(status) {
    this.input = null;
    if (status === this.status) return;
    this.status = status;
    this.onStatus(status);
  }

  connect() {
    const socket = this.socket = new WebSocket(`ws://${location.host}/wheel`);
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      if (message.status) this.setStatus(message.status);
      if (message.input) this.input = message.input;
    };
    socket.onclose = () => {
      if (this.closed) return;
      this.setStatus('offline');
      this.retry = setTimeout(() => this.connect(), RETRY_MS);
    };
  }

  close() {
    this.closed = true;
    clearTimeout(this.retry);
    this.socket?.close();
  }
}

export { WheelConnection };
