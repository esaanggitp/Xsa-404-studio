import { MusicMood, VoiceName, WatermarkPreset } from '../types/studio';

export interface PresetBackdrop {
  key: string;
  label: string;
  url: string;
  themeHint: string;
}

export const PRESET_BACKDROPS: PresetBackdrop[] = [
  {
    key: 'nusantara',
    label: 'Candi & Sejarah Nusantara',
    url: '/src/assets/images/theme_nusantara_kingdom_1796569529136.jpg',
    themeHint: 'Kerajaan kuno Asia Tenggara, candi batu vulkanik, kabut pagi',
  },
  {
    key: 'greek',
    label: 'Mitologi Yunani Klasik',
    url: '/src/assets/images/theme_greek_mythology_1796569528408.jpg',
    themeHint: 'Kuil marmer di tebing laut Aegea, obor senja epik',
  },
  {
    key: 'egypt',
    label: 'Dinasti Mesir Kuno',
    url: '/src/assets/images/theme_egypt_dynasty_1796569528755.jpg',
    themeHint: 'Kuil batu pasir dan obelisk di padang pasir keemasan',
  },
  {
    key: 'samurai',
    label: 'Kronik Feodal Jepang',
    url: '/src/assets/images/theme_samurai_history_1796569529891.jpg',
    themeHint: 'Kastil kayu di hutan berkabut dengan lentera fajar',
  },
  {
    key: 'cosmos',
    label: 'Asal-Usul Kosmos & Sains',
    url: '/src/assets/images/theme_cosmic_origins_1796569529827.jpg',
    themeHint: 'Astrolab kuningan antik berlatar nebula keemasan',
  },
  {
    key: 'ocean',
    label: 'Ekspedisi Samudra & Pelayaran',
    url: '/src/assets/images/theme_ocean_voyage_1796572415116.jpg',
    themeHint: 'Armada kapal kayu melintasi ombak badai di bawah cahaya senja',
  },
  {
    key: 'norse',
    label: 'Mitologi Nordik & Aurora',
    url: '/src/assets/images/theme_norse_myth_1796572416434.jpg',
    themeHint: 'Pegunungan fjord bersalju, batu rune kuno, obor dan aurora hijau',
  },
  {
    key: 'archive',
    label: 'Perpustakaan & Arsip Kuno',
    url: '/src/assets/images/theme_silk_archive_1796572416089.jpg',
    themeHint: 'Naskah perkamen kuno, astrolab, dan sinar matahari jendela batu',
  },
];

export const PRESET_MAP: Record<string, string> = Object.fromEntries(
  PRESET_BACKDROPS.map((b) => [b.key, b.url]),
);

export const STORY_LANGUAGES = [
  { value: 'Indonesian', label: 'Bahasa Indonesia' },
  { value: 'English', label: 'English (Global)' },
  { value: 'Japanese', label: '日本語 (Japanese)' },
  { value: 'Spanish', label: 'Español (Spanish)' },
  { value: 'Arabic', label: 'العربية (Arabic)' },
  { value: 'French', label: 'Français (French)' },
  { value: 'German', label: 'Deutsch (German)' },
];

export const VISUAL_STYLES = [
  'Dokumenter Sejarah Sinematik',
  'Lukisan Minyak Mitologi Klasik',
  'Arsip Kerajaan Nusantara Epik',
  'Sains Kosmik & Astronomi Gelap',
  'Misteri Peradaban Kuno Atmosferik',
  'Noir Dokumenter Klasik (Kontras Tinggi)',
  'Mitologi Nordik & Musim Dingin Epik',
  'Jalur Sutra & Kejayaan Timur Kuno',
  'Renaisans Chiaroscuro (Cahaya Dramatis)',
  'Kronik Perang & Benteng Abad Pertengahan',
  'Legenda Maritim & Samudra Badai',
  'Arsip Film Vintage 35mm',
  'Diorama Miniatur Sejarah 3D',
  'Novel Grafis Epik & Siluet Tajam',
  'Fantasi Gelap & Dunia Bawah',
  'Cyberpunk & Futuristik Distopia',
];

export const VOICE_OPTIONS: { value: VoiceName; label: string; character: string }[] = [
  { value: 'Charon', label: 'Charon — Narator Dokumenter Dalam', character: 'Berwibawa, tenang, cocok sejarah & mitologi' },
  { value: 'Kore', label: 'Kore — Narator Jelas & Emosional', character: 'Hangat, artikulatif, cocok kisah inspiratif' },
  { value: 'Fenrir', label: 'Fenrir — Narator Epik & Dramatis', character: 'Tegas, bertenaga, cocok perang & legenda' },
  { value: 'Puck', label: 'Puck — Narator Dinamis & Cepat', character: 'Enerjik, cocok YouTube Shorts 9:16' },
  { value: 'Zephyr', label: 'Zephyr — Narator Kontemplatif', character: 'Lembut, reflektif, cocok misteri & kosmos' },
];

export const MUSIC_MOOD_OPTIONS: { value: MusicMood; label: string; description: string }[] = [
  { value: 'ancient-mystic', label: 'Atmosfer Kuno & Mistis', description: 'Drone harmonik rendah bebas hak cipta' },
  { value: 'epic-orchestral', label: 'Orkestra Dokumenter Epik', description: 'Pad hangat & ketegangan sinematik' },
  { value: 'deep-cosmos', label: 'Ruang Angkasa Dalam', description: 'Sintesis ambient halus untuk sains/misteri' },
  { value: 'gentle-history', label: 'Kronik Sejarah Tenang', description: 'Nada kontemplatif lembut di bawah vokal' },
  { value: 'none', label: 'Tanpa Musik Latar', description: 'Hanya sulih suara narasi murni' },
];

export const STARTER_PROMPTS = [
  {
    title: 'Sumpah Palapa & Kejayaan Maritim Majapahit',
    topic: 'Kisah nyata strategi Mahapatih Gajah Mada menyatukan Nusantara melalui Sumpah Palapa dan armada laut Majapahit abad ke-14.',
    style: 'Arsip Kerajaan Nusantara Epik',
    preset: 'nusantara',
  },
  {
    title: 'Tragedi Sayap Lilin Icarus di Langit Aegea',
    topic: 'Mitologi Yunani tentang Daedalus dan Icarus yang melarikan diri dari Labirin Kreta menggunakan sayap bulu dan lilin.',
    style: 'Lukisan Minyak Mitologi Klasik',
    preset: 'greek',
  },
  {
    title: 'Misteri Pembangunan Piramida Agung Khufu',
    topic: 'Bagaimana insinyur Mesir Kuno mengangkut jutaan balok batu kapur raksasa melintasi Sungai Nil 4.500 tahun lalu.',
    style: 'Dokumenter Sejarah Sinematik',
    preset: 'egypt',
  },
  {
    title: 'Ragnarok: Senja Para Dewa Mitologi Nordik',
    topic: 'Kisah epik ramalan kehancuran Asgard, pertempuran Odin melawan Fenrir, dan lahirnya kembali dunia baru dalam mitologi Nordik.',
    style: 'Mitologi Nordik & Musim Dingin Epik',
    preset: 'norse',
  },
];

export const DEFAULT_WATERMARK_PRESET: WatermarkPreset = {
  id: 'default_channel',
  ownerId: 'local',
  name: 'Watermark Channel Utama',
  mode: 'text',
  channelText: '@ArsipNusantara',
  imageDataUrl: '',
  position: 'top-right',
  opacity: 0.72,
  scale: 1.0,
  accentColor: '#E5A93C',
  fontStyle: 'cinema',
};
