'use client';

import { useRef, useState, useEffect } from 'react';
import QRCode from 'qrcode';

const RATIOS = {
  '2:3': 2 / 3,
  '9:16': 9 / 16,
  '3:2': 3 / 2,
  '16:9': 16 / 9,
};

const CONCEPTS = [
  { nama: 'Studio Elegan', prompt: 'Keep the exact same face, facial features, and identity of the person. Only change the lighting and background to an elegant studio portrait with soft dramatic lighting. Do not alter the face.' },
  { nama: 'Latar Pantai', prompt: 'Keep the exact same face and person. Only replace the background with a beautiful beach at sunset. Do not change the face or body pose.' },
  { nama: 'Cat Air', prompt: 'Apply a soft watercolor painting style to the image while keeping the same face and making the facial features clearly recognizable. Do not change the identity.' },
  { nama: 'Cyberpunk', prompt: 'Keep the same face and identity. Change the style and background to cyberpunk neon with a futuristic city at night, but keep the facial features realistic and recognizable.' },
];

export default function BoothPage() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  const [ratio, setRatio] = useState('2:3');
  const [photo, setPhoto] = useState(null);
  const [countdown, setCountdown] = useState(null);
  const [error, setError] = useState(null);

  const [prompt, setPrompt] = useState('');
  const [mode, setMode] = useState('standard');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [aiError, setAiError] = useState(null);
  const [qrImage, setQrImage] = useState(null);

  useEffect(() => {
    async function startCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      } catch (e) {
        setError('Tidak bisa akses kamera. Pastikan kamu izinkan akses kamera di browser.');
      }
    }
    startCamera();
    return () => {
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function capture() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const target = RATIOS[ratio];
    const videoRatio = vw / vh;

    let sx, sy, sw, sh;
    if (videoRatio > target) {
      sh = vh; sw = vh * target; sx = (vw - sw) / 2; sy = 0;
    } else {
      sw = vw; sh = vw / target; sx = 0; sy = (vh - sh) / 2;
    }

    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext('2d');
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, sw, sh);

    setPhoto(canvas.toDataURL('image/jpeg', 0.92));
  }

  function startCountdown() {
    let n = 3;
    setCountdown(n);
    const timer = setInterval(() => {
      n -= 1;
      if (n <= 0) {
        clearInterval(timer);
        setCountdown(null);
        capture();
      } else {
        setCountdown(n);
      }
    }, 1000);
  }

  function reset() {
    setPhoto(null);
    setResult(null);
    setAiError(null);
    setQrImage(null);
  }

  async function prosesAI() {
    if (!photo || !prompt) return;
    setLoading(true);
    setAiError(null);
    setResult(null);
    setQrImage(null);
    try {
      const res = await fetch('/api/render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: photo, prompt, mode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memproses');

      setResult(data.hasilUrl);
      const downloadUrl = `${window.location.origin}/download/${data.sessionId}`;
      const qr = await QRCode.toDataURL(downloadUrl, { width: 240, margin: 1 });
      setQrImage(qr);
    } catch (e) {
      setAiError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-white flex flex-col items-center p-6 gap-5">
      <h1 className="text-2xl font-bold">Photobooth AI</h1>

      {error && <p className="text-red-400">{error}</p>}

      {!photo && (
        <div className="flex gap-2 flex-wrap justify-center">
          {Object.keys(RATIOS).map((r) => (
            <button
              key={r}
              onClick={() => setRatio(r)}
              className={`px-4 py-2 rounded-lg border ${ratio === r ? 'bg-white text-black' : 'border-neutral-700'}`}
            >
              {r}
            </button>
          ))}
        </div>
      )}

      <div
        className="relative bg-black rounded-xl overflow-hidden"
        style={{ aspectRatio: RATIOS[ratio], height: '50vh', maxWidth: '92vw' }}
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full h-full object-cover"
          style={{ transform: 'scaleX(-1)' }}
        />
        {photo && !result && (
          <img src={photo} alt="foto" className="absolute inset-0 w-full h-full object-cover" />
        )}
        {result && (
          <img src={result} alt="hasil AI" className="absolute inset-0 w-full h-full object-cover" />
        )}
        {countdown && (
          <div className="absolute inset-0 flex items-center justify-center text-8xl font-bold">
            {countdown}
          </div>
        )}
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-lg">
            Memproses AI...
          </div>
        )}
      </div>

      {!photo && (
        <button
          onClick={startCountdown}
          disabled={countdown !== null}
          className="px-8 py-3 bg-blue-600 rounded-full text-lg font-semibold disabled:opacity-50"
        >
          Foto
        </button>
      )}

      {photo && !result && (
        <div className="w-full max-w-md flex flex-col gap-3 items-center">
          <div className="flex gap-2 flex-wrap justify-center">
            {CONCEPTS.map((c) => (
              <button
                key={c.nama}
                onClick={() => setPrompt(c.prompt)}
                className="px-3 py-2 rounded-lg border border-neutral-700 text-sm hover:bg-neutral-800"
              >
                {c.nama}
              </button>
            ))}
          </div>

          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Pilih konsep di atas atau ketik perintah AI sendiri..."
            className="w-full p-3 rounded-lg bg-neutral-900 border border-neutral-700 text-sm"
            rows={3}
          />

          <div className="flex gap-2">
            <button
              onClick={() => setMode('standard')}
              className={`px-4 py-2 rounded-lg border ${mode === 'standard' ? 'bg-white text-black' : 'border-neutral-700'}`}
            >
              Standard
            </button>
            <button
              onClick={() => setMode('pro')}
              className={`px-4 py-2 rounded-lg border ${mode === 'pro' ? 'bg-white text-black' : 'border-neutral-700'}`}
            >
              Pro
            </button>
          </div>

          {aiError && <p className="text-red-400 text-sm text-center">{aiError}</p>}

          <div className="flex gap-3">
            <button onClick={reset} className="px-6 py-3 bg-neutral-700 rounded-full">
              Ulangi
            </button>
            <button
              onClick={prosesAI}
              disabled={loading || !prompt}
              className="px-6 py-3 bg-green-600 rounded-full font-semibold disabled:opacity-50"
            >
              Proses AI
            </button>
          </div>
        </div>
      )}

      {result && (
        <div className="flex flex-col items-center gap-4">
          {qrImage && (
            <div className="flex flex-col items-center gap-2">
              <p className="text-sm text-neutral-400">Scan untuk download foto</p>
              <img src={qrImage} alt="QR download" className="rounded-lg bg-white p-2" />
            </div>
          )}
          <button onClick={reset} className="px-8 py-3 bg-neutral-700 rounded-full text-lg">
            Foto Lagi
          </button>
        </div>
      )}

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}