// Hardware acceleration detector & encoder selector (Windows NVIDIA/AMD/Intel + Linux/macOS + CPU fallback)
const fs = require('fs');
const { spawnSync } = require('child_process');

function hasNvidiaGpu() {
  const r = spawnSync('nvidia-smi', ['-L'], { encoding: 'utf8', timeout: 3000, windowsHide: true });
  return r.status === 0 && /GPU\s+\d+/i.test(r.stdout || '');
}

function encoderSpecs(fast, lossless, preview) {
  const q = preview ? '25' : (fast ? '23' : '18');
  return {
    h264_nvenc: () => ['-c:v', 'h264_nvenc', '-preset', preview ? 'p6' : (fast ? 'p2' : 'p5'), '-rc', 'vbr', '-cq', q, '-b:v', '0', '-pix_fmt', 'yuv420p'],
    h264_amf: () => ['-c:v', 'h264_amf', '-quality', fast ? 'speed' : 'quality', '-rc', 'cqp', '-qp_i', q, '-qp_p', q, '-pix_fmt', 'yuv420p'],
    h264_qsv: () => ['-c:v', 'h264_qsv', '-preset', fast ? 'veryfast' : 'medium', '-global_quality', q, '-pix_fmt', 'yuv420p'],
    h264_videotoolbox: () => ['-c:v', 'h264_videotoolbox', '-q:v', fast ? '60' : '75', '-pix_fmt', 'yuv420p'],
    libx264: () => {
      if (preview) return ['-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-tune', 'animation', '-pix_fmt', 'yuv420p'];
      return ['-c:v', 'libx264', '-preset', fast ? 'veryfast' : 'medium', '-crf', lossless ? '15' : (fast ? '23' : '18'), '-pix_fmt', 'yuv420p'];
    },
  };
}

function testEncoder(name, extraArgs) {
  const r = spawnSync(
    'ffmpeg',
    ['-v', 'error', '-f', 'lavfi', '-i', 'color=c=black:s=256x144:d=0.05', ...extraArgs, '-frames:v', '1', '-f', 'null', '-'],
    { encoding: 'utf8', timeout: 5000, windowsHide: true }
  );
  return r.status === 0;
}

function detectHardware(argv = process.argv) {
  const forceCpu = argv.includes('--cpu') || process.env.BANGLA_TOON_HW === 'cpu';
  const forceGpu = argv.includes('--gpu') || process.env.BANGLA_TOON_HW === 'gpu';
  const mode = forceCpu ? 'cpu' : (forceGpu ? 'gpu' : 'auto');

  if (mode === 'cpu') {
    return { mode: 'cpu', hasGpu: false, encoder: 'libx264', label: 'CPU mode (libx264)' };
  }

  // Use cached detection passed from make.js to worker processes if available
  if (process.env.BANGLA_TOON_ENC && process.env.BANGLA_TOON_GPU !== undefined) {
    const encoder = process.env.BANGLA_TOON_ENC;
    const hasGpu = process.env.BANGLA_TOON_GPU === '1';
    return { mode, hasGpu, encoder, label: hasGpu ? `GPU active (${encoder})` : `CPU mode (${encoder})` };
  }

  const nvidia = hasNvidiaGpu();
  const specs = encoderSpecs(false, false, false);
  const order = process.platform === 'darwin'
    ? ['h264_videotoolbox', 'libx264']
    : ['h264_nvenc', 'h264_amf', 'h264_qsv', 'h264_vaapi'];

  let encoder = 'libx264';
  for (const cand of order) {
    if (cand === 'h264_vaapi') continue; // VAAPI needs -vaapi_device + hwupload filtergraph; prefer nvenc/amf/qsv/cpu
    if (testEncoder(cand, specs[cand]())) {
      encoder = cand;
      break;
    }
  }

  const hasGpu = encoder !== 'libx264' || nvidia;
  const label = hasGpu
    ? `GPU active (${encoder} + Chromium ${process.platform === 'win32' ? 'D3D11' : 'GL'})`
    : 'CPU fallback (libx264)';

  return { mode, hasGpu, encoder, label };
}

function ffmpegVideoArgs(encoder, { fast = false, lossless = false, preview = false } = {}) {
  const specs = encoderSpecs(fast, lossless, preview);
  if (lossless || !specs[encoder]) return specs.libx264();
  return specs[encoder]();
}

function chromiumLaunchArgs(hw, hasCustomExe) {
  const args = ['--no-sandbox'];
  if (hw && hw.hasGpu && hw.mode !== 'cpu') {
    args.push('--enable-gpu-rasterization', '--ignore-gpu-blocklist', '--use-gl=angle');
    if (process.platform === 'win32') args.push('--use-angle=d3d11');
    else {
      args.push('--enable-zero-copy');
      if (process.platform === 'darwin') args.push('--use-angle=metal');
    }
    return args;
  }
  return hasCustomExe ? args : [];
}

module.exports = { detectHardware, ffmpegVideoArgs, chromiumLaunchArgs };
