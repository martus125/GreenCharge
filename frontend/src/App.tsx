import { useEffect, useState } from 'react';
import { getHealth } from './api/health.api';

function App() {
  const [status, setStatus] = useState('Connecting to backend...');

  useEffect(() => {
    getHealth()
      .then((data) => {
        setStatus(
          data.status === 'ok'
            ? 'Backend connected successfully'
            : 'Unexpected backend status',
        );
      })
      .catch(() => {
        setStatus('Backend connection failed');
      });
  }, []);

  return (
    <main>
      <h1>GreenCharge</h1>
      <p>Smart EV charging planner</p>
      <p>{status}</p>
    </main>
  );
}

export default App;