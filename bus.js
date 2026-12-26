let io = null;
export const setIo = (server) => {
  io = server;
};
export function emitToUsers(ids, event, payload) {
  if (!io || !ids.length) return;
  io.to(ids.map((id) => `u:${id}`)).emit(event, payload);
}
export const broadcast = (event, payload) => io?.emit(event, payload);
