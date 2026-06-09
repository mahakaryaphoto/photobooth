import Replicate from 'replicate';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';

export const runtime = 'nodejs';
export const maxDuration = 60;

const replicate = new Replicate({ auth: process.env.REPLICATE_API_TOKEN });

// Pakai SERVICE ROLE key di server: akses penuh ke storage & database
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const MODELS = {
  standard: 'black-forest-labs/flux-kontext-pro',
  pro: 'black-forest-labs/flux-kontext-max',
};

export async function POST(req) {
  try {
    const { image, prompt, mode } = await req.json();
    if (!image || !prompt) {
      return Response.json({ error: 'Foto dan prompt wajib diisi' }, { status: 400 });
    }

    // 1) Render AI
    const model = MODELS[mode] || MODELS.standard;
    const output = await replicate.run(model, {
      input: {
        prompt,
        input_image: image,
        aspect_ratio: 'match_input_image',
        prompt_upsampling: false,
      },
    });

    let resultUrl;
    if (Array.isArray(output)) resultUrl = typeof output[0] === 'string' ? output[0] : output[0].url();
    else if (typeof output === 'string') resultUrl = output;
    else if (output && typeof output.url === 'function') resultUrl = output.url();
    else resultUrl = String(output);
    resultUrl = resultUrl.toString();

    // 2) Buat id sesi
    const sessionId = randomUUID();

    // 3) Upload foto ASLI (dari data URI) ke storage
    const asliBuffer = Buffer.from(image.split(',')[1], 'base64');
    const asliPath = `${sessionId}/asli.jpg`;
    await supabase.storage.from('photos').upload(asliPath, asliBuffer, {
      contentType: 'image/jpeg',
      upsert: true,
    });

    // 4) Ambil bytes hasil AI dari Replicate, lalu upload ke storage
    const aiResp = await fetch(resultUrl);
    const aiBuffer = Buffer.from(await aiResp.arrayBuffer());
    const hasilPath = `${sessionId}/hasil.jpg`;
    await supabase.storage.from('photos').upload(hasilPath, aiBuffer, {
      contentType: 'image/jpeg',
      upsert: true,
    });

    // 5) Ambil link publik kedua foto
    const asliUrl = supabase.storage.from('photos').getPublicUrl(asliPath).data.publicUrl;
    const hasilUrl = supabase.storage.from('photos').getPublicUrl(hasilPath).data.publicUrl;

    // 6) Catat ke database
    await supabase.from('sessions').insert({ id: sessionId });
    await supabase.from('photos').insert({
      session_id: sessionId,
      foto_asli: asliUrl,
      foto_hasil: hasilUrl,
      status: 'done',
      mode,
    });

    return Response.json({ sessionId, asliUrl, hasilUrl });
  } catch (e) {
    console.error(e);
    return Response.json({ error: 'Gagal: ' + e.message }, { status: 500 });
  }
}