import { YouTubeChannelInfo } from '../types/studio';

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface CalendarEventItem {
  id: string;
  summary: string;
  start?: { dateTime?: string; date?: string };
  htmlLink?: string;
}

function authHeaders(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
  };
}

async function parseGoogleError(res: Response, fallback: string): Promise<Error> {
  try {
    const raw = await res.text();
    const data = raw ? JSON.parse(raw) : null;
    const msg = data?.error?.message || fallback;
    return new Error(msg);
  } catch {
    return new Error(`${fallback} (HTTP ${res.status})`);
  }
}

// --- Google Drive ---
export async function listDriveFiles(token: string, queryFilter = ''): Promise<DriveFileItem[]> {
  const q = queryFilter
    ? encodeURIComponent(`trashed = false and (${queryFilter})`)
    : encodeURIComponent('trashed = false');
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?pageSize=20&fields=files(id,name,mimeType,modifiedTime,webViewLink)&q=${q}`,
    { headers: authHeaders(token) },
  );
  if (!res.ok) throw await parseGoogleError(res, 'Gagal memuat daftar file Google Drive.');
  const data = await res.json();
  return data.files || [];
}

export async function uploadBlobToDrive(
  token: string,
  fileName: string,
  blob: Blob,
  mimeType: string,
): Promise<DriveFileItem> {
  const metadata = {
    name: fileName,
    mimeType,
  };
  const boundary = 'kisahstudio_boundary_7f9a';
  const metaPart = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n`;
  const fileHeader = `--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`;
  const closing = `\r\n--${boundary}--`;

  const body = new Blob([metaPart, fileHeader, blob, closing], {
    type: `multipart/related; boundary=${boundary}`,
  });

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    },
  );

  if (!res.ok) throw await parseGoogleError(res, 'Gagal mengunggah file ke Google Drive.');
  return await res.json();
}

export async function fetchDriveImageAsDataUrl(token: string, fileId: string): Promise<string> {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`, {
    headers: authHeaders(token),
  });
  if (!res.ok) throw await parseGoogleError(res, 'Gagal mengunduh gambar dari Google Drive.');
  const blob = await res.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca data gambar Drive.'));
    reader.readAsDataURL(blob);
  });
}

// --- Google Docs ---
export function extractGoogleResourceId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/d\/([a-zA-Z0-9_-]+)/);
  return match ? match[1] : trimmed;
}

export async function readGoogleDocText(
  token: string,
  docIdOrUrl: string,
): Promise<{ title: string; text: string }> {
  const documentId = extractGoogleResourceId(docIdOrUrl);
  const res = await fetch(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}`,
    { headers: authHeaders(token) },
  );
  if (!res.ok) throw await parseGoogleError(res, 'Gagal membaca dokumen Google Docs.');
  const doc = await res.json();

  const chunks: string[] = [];
  const content = doc?.body?.content || [];
  for (const item of content) {
    const elements = item?.paragraph?.elements || [];
    const line = elements.map((el: any) => el?.textRun?.content || '').join('');
    if (line.trim()) chunks.push(line.trim());
  }

  return {
    title: doc?.title || 'Dokumen Tanpa Judul',
    text: chunks.join('\n\n'),
  };
}

// --- Google Sheets ---
export async function readGoogleSheetTopics(
  token: string,
  sheetIdOrUrl: string,
): Promise<{ title: string; sheetName: string; rows: string[][] }> {
  const spreadsheetId = extractGoogleResourceId(sheetIdOrUrl);
  const metaRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=properties.title,sheets.properties.title`,
    { headers: authHeaders(token) },
  );
  if (!metaRes.ok) throw await parseGoogleError(metaRes, 'Gagal membaca metadata Google Sheets.');
  const meta = await metaRes.json();
  const firstSheetTitle = meta?.sheets?.[0]?.properties?.title;
  if (!firstSheetTitle) {
    throw new Error('Spreadsheet tidak memiliki tab sheet yang dapat dibaca.');
  }

  const range = encodeURIComponent(`${firstSheetTitle}!A1:E30`);
  const valRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}`,
    { headers: authHeaders(token) },
  );
  if (!valRes.ok) throw await parseGoogleError(valRes, 'Gagal membaca baris data Google Sheets.');
  const valData = await valRes.json();

  return {
    title: meta?.properties?.title || 'Content Calendar',
    sheetName: firstSheetTitle,
    rows: valData.values || [],
  };
}

// --- Google Calendar ---
export async function listUpcomingCalendarEvents(token: string): Promise<CalendarEventItem[]> {
  const nowIso = encodeURIComponent(new Date().toISOString());
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${nowIso}&maxResults=10&singleEvents=true&orderBy=startTime`,
    { headers: authHeaders(token) },
  );
  if (!res.ok) throw await parseGoogleError(res, 'Gagal memuat jadwal Google Calendar.');
  const data = await res.json();
  return data.items || [];
}

export async function createReleaseCalendarEvent(
  token: string,
  params: { title: string; description: string; startIso: string },
): Promise<CalendarEventItem> {
  const startDate = new Date(params.startIso);
  const endDate = new Date(startDate.getTime() + 60 * 60 * 1000);

  const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      summary: `[YouTube Release] ${params.title}`,
      description: params.description,
      start: { dateTime: startDate.toISOString() },
      end: { dateTime: endDate.toISOString() },
    }),
  });
  if (!res.ok) throw await parseGoogleError(res, 'Gagal membuat jadwal di Google Calendar.');
  return await res.json();
}

// --- YouTube Data API v3 ---
export async function fetchMyYouTubeChannel(token: string): Promise<YouTubeChannelInfo | null> {
  const res = await fetch(
    'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true',
    { headers: authHeaders(token) },
  );
  if (!res.ok) throw await parseGoogleError(res, 'Gagal membaca data channel YouTube.');
  const data = await res.json();
  const item = data?.items?.[0];
  if (!item) return null;
  return {
    id: item.id,
    title: item.snippet?.title || 'Channel YouTube',
    customUrl: item.snippet?.customUrl,
    thumbnailUrl:
      item.snippet?.thumbnails?.high?.url ||
      item.snippet?.thumbnails?.medium?.url ||
      item.snippet?.thumbnails?.default?.url,
    subscriberCount: item.statistics?.subscriberCount,
  };
}

export async function uploadVideoToYouTube(params: {
  token: string;
  videoBlob: Blob;
  title: string;
  description: string;
  tags: string[];
  privacyStatus: 'private' | 'unlisted';
  containsSyntheticMedia: boolean;
  onProgress?: (pct: number) => void;
}): Promise<{ id: string; url: string }> {
  const { token, videoBlob, title, description, tags, privacyStatus, containsSyntheticMedia, onProgress } = params;

  onProgress?.(10);
  const initRes = await fetch(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Length': String(videoBlob.size),
        'X-Upload-Content-Type': videoBlob.type || 'video/webm',
      },
      body: JSON.stringify({
        snippet: {
          title: title.slice(0, 100),
          description: description.slice(0, 4500),
          tags: tags.slice(0, 15),
          categoryId: '27', // Education
        },
        status: {
          privacyStatus,
          selfDeclaredMadeForKids: false,
          containsSyntheticMedia,
        },
      }),
    },
  );

  if (!initRes.ok) {
    throw await parseGoogleError(initRes, 'Gagal memulai sesi upload YouTube.');
  }

  const uploadLocation = initRes.headers.get('Location');
  if (!uploadLocation) {
    throw new Error('URL sesi upload YouTube tidak diterima.');
  }

  onProgress?.(40);
  const uploadRes = await fetch(uploadLocation, {
    method: 'PUT',
    headers: {
      'Content-Type': videoBlob.type || 'video/webm',
    },
    body: videoBlob,
  });

  if (!uploadRes.ok) {
    throw await parseGoogleError(uploadRes, 'Gagal mengunggah video ke YouTube.');
  }

  const data = await uploadRes.json();
  onProgress?.(100);
  return {
    id: data.id,
    url: `https://studio.youtube.com/video/${data.id}/edit`,
  };
}
