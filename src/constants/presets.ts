import { MusicMood, VoiceName, WatermarkPreset } from '../types/studio';
import type { UiLanguage } from '../contexts/AppPreferencesContext';

export interface PresetBackdrop {
  key: string;
  label: string;
  labelEn: string;
  url: string;
  themeHint: string;
}

export const PRESET_BACKDROPS: PresetBackdrop[] = [
  {
    key: 'nusantara',
    label: 'Candi & Sejarah Nusantara',
    labelEn: 'Nusantara Temples & History',
    url: '/src/assets/images/theme_nusantara_kingdom_1796569529136.jpg',
    themeHint: 'Kerajaan kuno Asia Tenggara, candi batu vulkanik, kabut pagi',
  },
  {
    key: 'greek',
    label: 'Mitologi Yunani Klasik',
    labelEn: 'Classical Greek Mythology',
    url: '/src/assets/images/theme_greek_mythology_1796569528408.jpg',
    themeHint: 'Kuil marmer di tebing laut Aegea, obor senja epik',
  },
  {
    key: 'egypt',
    label: 'Dinasti Mesir Kuno',
    labelEn: 'Ancient Egyptian Dynasty',
    url: '/src/assets/images/theme_egypt_dynasty_1796569528755.jpg',
    themeHint: 'Kuil batu pasir dan obelisk di padang pasir keemasan',
  },
  {
    key: 'samurai',
    label: 'Kronik Feodal Jepang',
    labelEn: 'Feudal Japan Chronicles',
    url: '/src/assets/images/theme_samurai_history_1796569529891.jpg',
    themeHint: 'Kastil kayu di hutan berkabut dengan lentera fajar',
  },
  {
    key: 'cosmos',
    label: 'Asal-Usul Kosmos & Sains',
    labelEn: 'Cosmic Origins & Science',
    url: '/src/assets/images/theme_cosmic_origins_1796569529827.jpg',
    themeHint: 'Astrolab kuningan antik berlatar nebula keemasan',
  },
  {
    key: 'ocean',
    label: 'Ekspedisi Samudra & Pelayaran',
    labelEn: 'Ocean Expeditions & Voyages',
    url: '/src/assets/images/theme_ocean_voyage_1796572415116.jpg',
    themeHint: 'Armada kapal kayu melintasi ombak badai di bawah cahaya senja',
  },
  {
    key: 'norse',
    label: 'Mitologi Nordik & Aurora',
    labelEn: 'Norse Mythology & Aurora',
    url: '/src/assets/images/theme_norse_myth_1796572416434.jpg',
    themeHint: 'Pegunungan fjord bersalju, batu rune kuno, obor dan aurora hijau',
  },
  {
    key: 'archive',
    label: 'Perpustakaan & Arsip Kuno',
    labelEn: 'Ancient Library & Archives',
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

export const VISUAL_STYLE_ITEMS: { value: string; labelId: string; labelEn: string }[] = [
  {
    value: 'Dokumenter Sejarah Sinematik',
    labelId: 'Dokumenter Sejarah Sinematik',
    labelEn: 'Cinematic Historical Documentary',
  },
  {
    value: 'Lukisan Minyak Mitologi Klasik',
    labelId: 'Lukisan Minyak Mitologi Klasik',
    labelEn: 'Classical Mythology Oil Painting',
  },
  {
    value: 'Arsip Kerajaan Nusantara Epik',
    labelId: 'Arsip Kerajaan Nusantara Epik',
    labelEn: 'Epic Nusantara Kingdom Archives',
  },
  {
    value: 'Sains Kosmik & Astronomi Gelap',
    labelId: 'Sains Kosmik & Astronomi Gelap',
    labelEn: 'Dark Cosmic Science & Astronomy',
  },
  {
    value: 'Misteri Peradaban Kuno Atmosferik',
    labelId: 'Misteri Peradaban Kuno Atmosferik',
    labelEn: 'Atmospheric Ancient Civilization Mystery',
  },
  {
    value: 'Noir Dokumenter Klasik (Kontras Tinggi)',
    labelId: 'Noir Dokumenter Klasik (Kontras Tinggi)',
    labelEn: 'Classic Documentary Noir (High Contrast)',
  },
  {
    value: 'Mitologi Nordik & Musim Dingin Epik',
    labelId: 'Mitologi Nordik & Musim Dingin Epik',
    labelEn: 'Epic Norse Mythology & Winter',
  },
  {
    value: 'Jalur Sutra & Kejayaan Timur Kuno',
    labelId: 'Jalur Sutra & Kejayaan Timur Kuno',
    labelEn: 'Silk Road & Ancient Eastern Empires',
  },
  {
    value: 'Renaisans Chiaroscuro (Cahaya Dramatis)',
    labelId: 'Renaisans Chiaroscuro (Cahaya Dramatis)',
    labelEn: 'Renaissance Chiaroscuro (Dramatic Light)',
  },
  {
    value: 'Kronik Perang & Benteng Abad Pertengahan',
    labelId: 'Kronik Perang & Benteng Abad Pertengahan',
    labelEn: 'Medieval Warfare & Fortress Chronicles',
  },
  {
    value: 'Legenda Maritim & Samudra Badai',
    labelId: 'Legenda Maritim & Samudra Badai',
    labelEn: 'Maritime Legends & Stormy Seas',
  },
  {
    value: 'Arsip Film Vintage 35mm',
    labelId: 'Arsip Film Vintage 35mm',
    labelEn: 'Vintage 35mm Film Archive',
  },
  {
    value: 'Diorama Miniatur Sejarah 3D',
    labelId: 'Diorama Miniatur Sejarah 3D',
    labelEn: '3D Historical Miniature Diorama',
  },
  {
    value: 'Novel Grafis Epik & Siluet Tajam',
    labelId: 'Novel Grafis Epik & Siluet Tajam',
    labelEn: 'Epic Graphic Novel & Sharp Silhouettes',
  },
  {
    value: 'Fantasi Gelap & Dunia Bawah',
    labelId: 'Fantasi Gelap & Dunia Bawah',
    labelEn: 'Dark Fantasy & Underworld',
  },
  {
    value: 'Cyberpunk & Futuristik Distopia',
    labelId: 'Cyberpunk & Futuristik Distopia',
    labelEn: 'Cyberpunk & Futuristic Dystopia',
  },
];

export const VISUAL_STYLES = VISUAL_STYLE_ITEMS.map((item) => item.value);

export const VOICE_OPTIONS: {
  value: VoiceName;
  label: string;
  labelEn: string;
  character: string;
}[] = [
  {
    value: 'Charon',
    label: 'Charon — Narator Dokumenter Dalam',
    labelEn: 'Charon — Deep Documentary Narrator',
    character: 'Berwibawa, tenang, cocok sejarah & mitologi',
  },
  {
    value: 'Kore',
    label: 'Kore — Narator Jelas & Emosional',
    labelEn: 'Kore — Clear & Expressive Narrator',
    character: 'Hangat, artikulatif, cocok kisah inspiratif',
  },
  {
    value: 'Fenrir',
    label: 'Fenrir — Narator Epik & Dramatis',
    labelEn: 'Fenrir — Epic & Dramatic Narrator',
    character: 'Tegas, bertenaga, cocok perang & legenda',
  },
  {
    value: 'Puck',
    label: 'Puck — Narator Dinamis & Cepat',
    labelEn: 'Puck — Dynamic & Brisk Narrator',
    character: 'Enerjik, cocok YouTube Shorts 9:16',
  },
  {
    value: 'Zephyr',
    label: 'Zephyr — Narator Kontemplatif',
    labelEn: 'Zephyr — Contemplative Narrator',
    character: 'Lembut, reflektif, cocok misteri & kosmos',
  },
];

export const MUSIC_MOOD_OPTIONS: {
  value: MusicMood;
  label: string;
  labelEn: string;
  description: string;
}[] = [
  {
    value: 'ancient-mystic',
    label: 'Atmosfer Kuno & Mistis',
    labelEn: 'Ancient & Mystic Atmosphere',
    description: 'Drone harmonik rendah bebas hak cipta',
  },
  {
    value: 'epic-orchestral',
    label: 'Orkestra Dokumenter Epik',
    labelEn: 'Epic Documentary Orchestral',
    description: 'Pad hangat & ketegangan sinematik',
  },
  {
    value: 'deep-cosmos',
    label: 'Ruang Angkasa Dalam',
    labelEn: 'Deep Space Cosmos',
    description: 'Sintesis ambient halus untuk sains/misteri',
  },
  {
    value: 'gentle-history',
    label: 'Kronik Sejarah Tenang',
    labelEn: 'Gentle History Chronicle',
    description: 'Nada kontemplatif lembut di bawah vokal',
  },
  {
    value: 'none',
    label: 'Tanpa Musik Latar',
    labelEn: 'No Background Music',
    description: 'Hanya sulih suara narasi murni',
  },
];

export const STARTER_PROMPTS = [
  {
    title: 'Sumpah Palapa & Kejayaan Maritim Majapahit',
    titleEn: 'Palapa Oath & Majapahit Maritime Glory',
    topic:
      'Kisah nyata strategi Mahapatih Gajah Mada menyatukan Nusantara melalui Sumpah Palapa dan armada laut Majapahit abad ke-14.',
    topicEn:
      'The true chronicle of Prime Minister Gajah Mada uniting the Indonesian archipelago through the Palapa Oath and the 14th-century Majapahit naval fleet.',
    style: 'Arsip Kerajaan Nusantara Epik',
    preset: 'nusantara',
  },
  {
    title: 'Tragedi Sayap Lilin Icarus di Langit Aegea',
    titleEn: 'Tragedy of Icarus Wax Wings Above the Aegean',
    topic:
      'Mitologi Yunani tentang Daedalus dan Icarus yang melarikan diri dari Labirin Kreta menggunakan sayap bulu dan lilin.',
    topicEn:
      'Greek mythology of Daedalus and Icarus escaping the Cretan Labyrinth using wings crafted from feathers and wax.',
    style: 'Lukisan Minyak Mitologi Klasik',
    preset: 'greek',
  },
  {
    title: 'Misteri Pembangunan Piramida Agung Khufu',
    titleEn: 'Mystery of Building the Great Pyramid of Khufu',
    topic:
      'Bagaimana insinyur Mesir Kuno mengangkut jutaan balok batu kapur raksasa melintasi Sungai Nil 4.500 tahun lalu.',
    topicEn:
      'How Ancient Egyptian engineers transported millions of massive limestone blocks across the Nile 4,500 years ago.',
    style: 'Dokumenter Sejarah Sinematik',
    preset: 'egypt',
  },
  {
    title: 'Ragnarok: Senja Para Dewa Mitologi Nordik',
    titleEn: 'Ragnarok: Twilight of the Norse Gods',
    topic:
      'Kisah epik ramalan kehancuran Asgard, pertempuran Odin melawan Fenrir, dan lahirnya kembali dunia baru dalam mitologi Nordik.',
    topicEn:
      'The epic prophecy of Asgard falling, Odin’s battle against Fenrir, and the rebirth of a new world in Norse mythology.',
    style: 'Mitologi Nordik & Musim Dingin Epik',
    preset: 'norse',
  },
];

export function getPresetBackdropLabel(b: PresetBackdrop, lang: UiLanguage): string {
  return lang === 'en' ? b.labelEn : b.label;
}

export function getMusicMoodLabel(
  m: { label: string; labelEn: string },
  lang: UiLanguage,
): string {
  return lang === 'en' ? m.labelEn : m.label;
}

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
