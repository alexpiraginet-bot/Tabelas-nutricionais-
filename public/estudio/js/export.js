/* Export: decode the source, composite every frame, encode and write the file on this device. */
'use strict';

class Cancelled extends Error {}

async function pickCodecs(hasAudio) {
  const MB = Mediabunny;
  const size = { width: W, height: H, bitrate: 8e6 };
  let video = null, container = 'mp4';
  if (await MB.canEncodeVideo('avc', size)) video = 'avc';
  else if (await MB.canEncodeVideo('vp9', size)) { video = 'vp9'; container = 'webm'; }
  else if (await MB.canEncodeVideo('vp8', size)) { video = 'vp8'; container = 'webm'; }
  if (!video) throw new Error('Este aparelho não codifica vídeo no navegador. Abra o editor no Safari (iPhone atualizado) ou no Chrome.');
  let audio = null;
  if (hasAudio) {
    const opts = { numberOfChannels: 2, sampleRate: SR, bitrate: 160000 };
    if (container === 'mp4') {
      if (!(await MB.canEncodeAudio('aac', opts)) && window.MediabunnyAacEncoder) {
        try { MediabunnyAacEncoder.registerAacEncoder(); } catch (e) { console.warn('aac fallback unavailable', e); }
      }
      if (await MB.canEncodeAudio('aac', opts)) audio = 'aac';
    }
    if (!audio && await MB.canEncodeAudio('opus', opts)) audio = 'opus';
  }
  return { video, audio, container };
}

function sliceBuffer(buf, from, to) {
  const out = new AudioBuffer({ numberOfChannels: buf.numberOfChannels, length: to - from, sampleRate: buf.sampleRate });
  for (let c = 0; c < buf.numberOfChannels; c++) out.copyToChannel(buf.getChannelData(c).subarray(from, to), c);
  return out;
}

/* Source frames in the order the timeline asks for them. Falls back to seeking when WebCodecs cannot decode the file. */
async function* sourceFrames(file, video, plan, total) {
  if (plan.mode === 'scratch') { for (let i = 0; i < total; i++) yield null; return; }
  const MB = Mediabunny;
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 1.2 * Math.max(W / video.w, H / video.h));
  canvas.width = Math.max(2, Math.round(video.w * scale));
  canvas.height = Math.max(2, Math.round(video.h * scale));
  const g = canvas.getContext('2d');
  const frame = { src: canvas, w: canvas.width, h: canvas.height };

  let sink = null, first = 0;
  try {
    const input = new MB.Input({ source: new MB.BlobSource(file), formats: MB.ALL_FORMATS });
    const track = await input.getPrimaryVideoTrack();
    if (track && await track.canDecode()) {
      first = await track.getFirstTimestamp();
      sink = new MB.VideoSampleSink(track);
    }
  } catch (e) { console.warn('demux failed, using seek', e); }

  if (sink) {
    function* times() { for (let i = 0; i < total; i++) yield first + plan.map.toSrc(i / FPS) + 0.001; }
    for await (const sample of sink.samplesAtTimestamps(times())) {
      if (sample) { sample.draw(g, 0, 0, canvas.width, canvas.height); sample.close(); }
      yield frame;
    }
  } else {
    for (let i = 0; i < total; i++) {
      await seekVideo(video.el, plan.map.toSrc(i / FPS));
      g.drawImage(video.el, 0, 0, canvas.width, canvas.height);
      yield frame;
    }
  }
}

async function exportVideo({ file, video, plan, audio, assets, onStage, onProgress, signal }) {
  const MB = Mediabunny;
  const music = assets.music || await synthMusic(plan.p.mood, plan.duration);
  const needAudio = !!(audio || music || assets.dub || plan.p.sfx);
  const codecs = await pickCodecs(needAudio);
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d', { alpha: false });

  const output = new MB.Output({
    format: codecs.container === 'mp4' ? new MB.Mp4OutputFormat({ fastStart: 'in-memory' }) : new MB.WebMOutputFormat(),
    target: new MB.BufferTarget(),
  });
  const vsrc = new MB.CanvasSource(canvas, { codec: codecs.video, bitrate: 8e6, keyFrameInterval: 2 });
  output.addVideoTrack(vsrc, { frameRate: FPS });
  let asrc = null;
  if (codecs.audio) { asrc = new MB.AudioBufferSource({ codec: codecs.audio, bitrate: 160000 }); output.addAudioTrack(asrc); }
  await output.start();

  const total = Math.max(1, Math.round(plan.duration * FPS));
  let poster = '';
  const posterAt = Math.min(total - 1, Math.round(1.2 * FPS));
  try {
    onStage?.('render');
    let i = 0;
    for await (const frame of sourceFrames(file, video, plan, total)) {
      if (signal?.aborted) throw new Cancelled();
      renderFrame(g, i / FPS, plan, frame, assets);
      await vsrc.add(i / FPS, 1 / FPS);
      if (i === posterAt) poster = canvas.toDataURL('image/jpeg', 0.7);
      i++;
      if (i % 5 === 0 || i === total) { onProgress?.(i / total); await tick(); }
    }
    vsrc.close();

    onStage?.('mix');
    await tick();
    if (asrc) {
      const mix = await mixAudio(plan, audio, music, assets.dub);
      if (mix) {
        for (let from = 0; from < mix.length; from += SR) {
          if (signal?.aborted) throw new Cancelled();
          await asrc.add(sliceBuffer(mix, from, Math.min(mix.length, from + SR)));
        }
      }
      asrc.close();
    }
    await output.finalize();
  } catch (e) {
    try { await output.cancel(); } catch { /* already closed */ }
    throw e;
  }
  const type = codecs.container === 'mp4' ? 'video/mp4' : 'video/webm';
  return { blob: new Blob([output.target.buffer], { type }), ext: codecs.container, codecs, poster, duration: total / FPS };
}
