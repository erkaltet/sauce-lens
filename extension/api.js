// Pencarian file lokal lewat API resmi yang memang mendukung upload:
// - trace.moe: POST multipart ke api.trace.moe/search (tanpa API key)
// - SauceNAO: POST multipart ke saucenao.com/search.php (butuh api_key)

function formatTime(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const m = Math.floor(s / 60);
  const r = String(s % 60).padStart(2, "0");
  return `${m}:${r}`;
}

export async function searchTraceMoeFile(file) {
  const form = new FormData();
  form.append("image", file);
  const res = await fetch("https://api.trace.moe/search?anilistInfo=1&cutBorders=1", {
    method: "POST",
    body: form,
  });
  if (!res.ok) {
    throw new Error(`trace.moe menjawab HTTP ${res.status}. Coba lagi sebentar lagi.`);
  }
  const data = await res.json();
  if (data.error) throw new Error(`trace.moe: ${data.error}`);
  return (data.result || []).slice(0, 5).map((r) => {
    const title =
      r.anilist?.title?.romaji || r.anilist?.title?.english || r.filename || "Tanpa judul";
    const episode = r.episode != null ? `Episode ${r.episode}` : "";
    const when = r.from != null ? `di ${formatTime(r.from)}` : "";
    return {
      engine: "trace.moe",
      similarity: Math.round((Number(r.similarity) || 0) * 1000) / 10,
      title,
      detail: [episode, when].filter(Boolean).join(" · "),
      url: r.anilist?.id ? `https://anilist.co/anime/${r.anilist.id}` : null,
      thumbnail: r.image || null,
    };
  });
}

export async function searchSauceNaoFile(file, apiKey) {
  if (!apiKey) {
    throw new Error(
      "SauceNAO untuk file lokal butuh API key. Isi di halaman Pengaturan, atau pakai URL gambar publik."
    );
  }
  const form = new FormData();
  form.append("file", file);
  const params = new URLSearchParams({
    output_type: "2",
    db: "999",
    numres: "10",
    api_key: apiKey,
  });
  const res = await fetch(`https://saucenao.com/search.php?${params.toString()}`, {
    method: "POST",
    body: form,
  });
  if (res.status === 429) {
    throw new Error("SauceNAO: kena rate limit. Tunggu sebentar lalu coba lagi.");
  }
  if (res.status === 403) {
    throw new Error("SauceNAO: API key ditolak (HTTP 403). Periksa lagi key di Pengaturan.");
  }
  if (!res.ok) {
    throw new Error(`SauceNAO menjawab HTTP ${res.status}.`);
  }
  const data = await res.json();
  const header = data.header || {};
  if (header.status !== 0 && !(data.results || []).length) {
    throw new Error(`SauceNAO: ${header.message || "pencarian gagal."}`);
  }
  return (data.results || []).slice(0, 10).map((r) => {
    const d = r.data || {};
    const title =
      d.title || d.source || d.material || d.characters || d.creator || "Tanpa judul";
    const creator = Array.isArray(d.creator) ? d.creator.join(", ") : d.creator;
    return {
      engine: "SauceNAO",
      similarity: Math.round((Number(r.header?.similarity) || 0) * 10) / 10,
      title: String(title),
      detail: [creator, r.header?.index_name].filter(Boolean).join(" · "),
      url: (d.ext_urls && d.ext_urls[0]) || null,
      thumbnail: r.header?.thumbnail || null,
    };
  });
}
