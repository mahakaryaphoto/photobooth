import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

export default async function DownloadPage({ params }) {
  const { id } = await params;

  const { data: photos } = await supabase
    .from('photos')
    .select('*')
    .eq('session_id', id);

  const foto = photos && photos[0];

  if (!foto) {
    return (
      <div className="min-h-screen bg-neutral-950 text-white flex items-center justify-center">
        Foto tidak ditemukan.
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-white flex flex-col items-center p-6 gap-6">
      <h1 className="text-2xl font-bold">Foto Kamu</h1>

      <div className="flex flex-col gap-8 w-full max-w-md">
        <div className="flex flex-col gap-2">
          <p className="text-sm text-neutral-400">Hasil AI</p>
          <img src={foto.foto_hasil} alt="hasil AI" className="rounded-xl w-full" />
          
            href={foto.foto_hasil + '?download=hasil-ai.jpg'}
            className="px-4 py-3 bg-blue-600 rounded-lg text-center font-semibold"
          >
            Download Hasil AI
          </a>
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-sm text-neutral-400">Foto Asli</p>
          <img src={foto.foto_asli} alt="foto asli" className="rounded-xl w-full" />
          
            href={foto.foto_asli + '?download=asli.jpg'}
            className="px-4 py-3 bg-neutral-700 rounded-lg text-center"
          >
            Download Asli
          </a>
        </div>
      </div>
    </div>
  );
}