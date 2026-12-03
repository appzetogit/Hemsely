// Regression: listeners used to be re-added on every 'connect', so each reconnect
// made chat handlers fire one extra time per incoming message.
jest.mock('socket.io-client', () => {
  const { Emitter } = jest.requireActual('@socket.io/component-emitter');
  return { io: () => new Emitter() };
});

import { socketService } from '../src/services/socketService';
import { appStorage } from '../src/shared/services/storage';

test('a handler fires once per event across reconnects and is fully removed', () => {
  appStorage.set('user_token', 't');
  const early = jest.fn();
  const unsubEarly = socketService.on('new_message', early); // registered before connect
  const socket: any = socketService.connect();
  const late = jest.fn();
  const unsubLate = socketService.on('new_message', late); // registered after connect

  socket.emit('connect');
  socket.emit('connect'); // auto-reconnect
  socket.emit('new_message', {});
  expect(early).toHaveBeenCalledTimes(1);
  expect(late).toHaveBeenCalledTimes(1);

  unsubEarly();
  unsubLate();
  socket.emit('new_message', {});
  expect(early).toHaveBeenCalledTimes(1);
  expect(late).toHaveBeenCalledTimes(1);
});
