/*
 * Mesh WebRTC: каждый участник соединяется с каждым.
 * Новичок шлёт offer всем, кто уже в звонке; остальные только отвечают.
 * В каждом соединении сразу есть аудио и видео, поэтому камеру и экран
 * можно включать на ходу через replaceTrack без пересогласования.
 */
export function createPeer({ iceServers, send, onStream, onState }) {
  const pc = new RTCPeerConnection({ iceServers });
  const remote = new MediaStream();
  const pending = [];

  pc.onicecandidate = (e) => e.candidate && send({ candidate: e.candidate });
  pc.ontrack = (e) => {
    remote.addTrack(e.track);
    onStream(new MediaStream(remote.getTracks()));
  };
  pc.onconnectionstatechange = () => onState(pc.connectionState);

  const flush = async () => {
    while (pending.length) await pc.addIceCandidate(pending.shift()).catch(() => {});
  };

  return {
    pc,
    async offer(tracks) {
      pc.addTransceiver(tracks.audio || 'audio', { direction: 'sendrecv' });
      pc.addTransceiver(tracks.video || 'video', { direction: 'sendrecv' });
      await pc.setLocalDescription();
      send({ description: pc.localDescription });
    },
    async signal({ description, candidate }, tracks) {
      if (candidate) {
        if (pc.remoteDescription) await pc.addIceCandidate(candidate).catch(() => {});
        else pending.push(candidate);
        return;
      }
      await pc.setRemoteDescription(description);
      if (description.type === 'offer') {
        for (const t of pc.getTransceivers()) {
          t.direction = 'sendrecv';
          await t.sender.replaceTrack(tracks()[t.receiver.track.kind] || null);
        }
        await pc.setLocalDescription();
        send({ description: pc.localDescription });
      }
      await flush();
    },
    replace(kind, track) {
      const t = pc.getTransceivers().find((x) => x.receiver.track.kind === kind);
      return t?.sender.replaceTrack(track);
    },
    close: () => pc.close(),
  };
}
