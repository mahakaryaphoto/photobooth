import Replicate from 'replicate';

export const runtime = 'nodejs';
export const maxDuration = 60; // beri waktu sampai 60 detik

const replicate = new Replicate({ auth: process.env.REPLICATE_API_TOKEN });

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

    const model = MODELS[mode] || MODELS.standard;
    const output = await replicate.run(model, {
      input: { prompt, input_image: image },
    });

    // Bentuk output bisa beda-beda, kita rapikan jadi 1 link
    let url;
    if (Array.isArray(output)) {
      url = typeof output[0] === 'string' ? output[0] : output[0].url();
    } else if (typeof output === 'string') {
      url = output;
    } else if (output && typeof output.url === 'function') {
      url = output.url();
    } else {
      url = String(output);
    }

    return Response.json({ url: url.toString() });
  } catch (e) {
    console.error(e);
    return Response.json({ error: 'Gagal memproses AI: ' + e.message }, { status: 500 });
  }
}