import {
  isRoutineDayListened,
  isValidJournalPhotoUrl,
  type CommunityResult,
  type CustomRequest,
  type GlowUpLog,
  type JournalEntry,
  type Playlist,
  type PrivateProfile,
  type PublicProfile,
  type RoutineLog,
  type Subliminal,
  type VisionItem,
} from '../types';

export interface AccountExportData {
  exportedAt: string;
  account: {
    uid: string;
    email: string;
    displayName: string;
    createdAt: string | null;
  };
  publicProfile: PublicProfile | null;
  privateProfile: Partial<PrivateProfile> | null;
  playlists: Playlist[];
  routineLogs: RoutineLog[];
  journalEntries: JournalEntry[];
  visionItems: VisionItem[];
  glowUpLogs: GlowUpLog[];
  communityResults: CommunityResult[];
  customRequests: CustomRequest[];
  followers: string[];
  following: string[];
  subliminalTitlesById: Record<string, string>;
}

function escapeHtml(raw: unknown): string {
  const str = raw === null || raw === undefined ? '' : String(raw);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHref(url: unknown): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed.startsWith('https://')) return '';
  return escapeHtml(trimmed);
}

function safeImgSrc(url: unknown): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed || !isValidJournalPhotoUrl(trimmed)) return '';
  return escapeHtml(trimmed);
}

function formatReadableTimestamp(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'string') {
    const ms = Date.parse(value);
    if (!Number.isNaN(ms)) {
      return new Date(ms)
        .toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
        .toLowerCase();
    }
    return value;
  }
  if (
    typeof value === 'object' &&
    'toDate' in (value as Record<string, unknown>) &&
    typeof (value as { toDate?: unknown }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date })
      .toDate()
      .toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
      .toLowerCase();
  }
  return '';
}

export function buildAccountExportHtml(data: AccountExportData): string {
  const handle = data.publicProfile?.handle || 'listener';
  const displayName =
    data.publicProfile?.displayName ||
    data.privateProfile?.displayName ||
    data.account.displayName ||
    'sweetener listener';
  const bio = data.publicProfile?.bio || '';
  const avatarSrc = safeImgSrc(data.publicProfile?.avatarUrl);

  const listenEntries = Object.entries(data.privateProfile?.listenCounts || {}).filter(
    ([, count]) => typeof count === 'number' && count > 0,
  );
  const totalListens = listenEntries.reduce((sum, [, count]) => sum + count, 0);

  const sortedRoutineLogs = [...data.routineLogs].sort((a, b) =>
    b.dateKey.localeCompare(a.dateKey),
  );
  const listenedDaysCount = sortedRoutineLogs.filter((l) => isRoutineDayListened(l)).length;

  const playlistsHtml =
    data.playlists.length === 0
      ? '<p class="empty">no playlists saved yet.</p>'
      : data.playlists
          .map((pl) => {
            const tracks = pl.subliminalIds
              .map((id) => `<li>${escapeHtml(data.subliminalTitlesById[id] || id)}</li>`)
              .join('');
            return `
              <div class="card">
                <div class="card-head">
                  <strong>${escapeHtml(pl.name)}</strong>
                  <span class="meta">${pl.subliminalIds.length} tracks</span>
                </div>
                ${pl.description ? `<p class="muted">${escapeHtml(pl.description)}</p>` : ''}
                ${tracks ? `<ul class="list">${tracks}</ul>` : ''}
              </div>
            `;
          })
          .join('');

  const routineHtml =
    sortedRoutineLogs.length === 0
      ? '<p class="empty">no routine calendar days logged yet.</p>'
      : `
        <table>
          <thead>
            <tr>
              <th>date</th>
              <th>listened</th>
              <th>hydrated</th>
              <th>tracks checked</th>
              <th>intention</th>
            </tr>
          </thead>
          <tbody>
            ${sortedRoutineLogs
              .map(
                (log) => `
              <tr>
                <td>${escapeHtml(log.dateKey)}</td>
                <td>${isRoutineDayListened(log) ? 'yes' : 'no'}</td>
                <td>${log.hydrated ? 'yes' : 'no'}</td>
                <td>${log.completedIds?.length || 0}</td>
                <td>${escapeHtml(log.intention || '—')}</td>
              </tr>
            `,
              )
              .join('')}
          </tbody>
        </table>
      `;

  const journalHtml =
    data.journalEntries.length === 0
      ? '<p class="empty">no journal entries saved yet.</p>'
      : data.journalEntries
          .map((entry) => {
            const photos = (entry.photoUrls || [])
              .map((src) => safeImgSrc(src))
              .filter(Boolean)
              .map((safe) => `<img src="${safe}" alt="journal photo" class="thumb" />`)
              .join('');
            return `
              <article class="card">
                <div class="card-head">
                  <strong>${escapeHtml(entry.title)}</strong>
                  <span class="meta">${escapeHtml(entry.entryDate)} · ${escapeHtml(entry.category)}${entry.mood ? ` · ${escapeHtml(entry.mood)}` : ''}</span>
                </div>
                <p class="body-text">${escapeHtml(entry.body)}</p>
                ${photos ? `<div class="photo-row">${photos}</div>` : ''}
              </article>
            `;
          })
          .join('');

  const visionHtml =
    data.visionItems.length === 0
      ? '<p class="empty">no vision board cards saved yet.</p>'
      : `<div class="grid">${data.visionItems
          .map((item) => {
            const img = safeImgSrc(item.imageUrl);
            return `
              <div class="card">
                ${img ? `<img src="${img}" alt="${escapeHtml(item.caption)}" class="vision-img" />` : ''}
                <strong>${escapeHtml(item.caption)}</strong>
                <p class="meta">${escapeHtml(item.category)}</p>
                <p class="body-text">${escapeHtml(item.intention)}</p>
              </div>
            `;
          })
          .join('')}</div>`;

  const glowUpHtml =
    data.glowUpLogs.length === 0
      ? '<p class="empty">no glow-up milestones saved yet.</p>'
      : data.glowUpLogs
          .map(
            (log) => `
          <div class="card">
            <div class="card-head">
              <strong>${escapeHtml(log.title)}</strong>
              <span class="meta">${escapeHtml(log.entryDate)} · ${escapeHtml(log.category)}${log.feeling ? ` · ${escapeHtml(log.feeling)}` : ''}</span>
            </div>
            <p class="body-text">${escapeHtml(log.milestoneNote)}</p>
          </div>
        `,
          )
          .join('');

  const postsHtml =
    data.communityResults.length === 0
      ? '<p class="empty">no feed posts yet.</p>'
      : data.communityResults
          .map((post) => {
            const img = safeImgSrc(post.imageUrl);
            const dateStr = formatReadableTimestamp(post.createdAt);
            return `
              <article class="card">
                <div class="card-head">
                  <strong>${escapeHtml(post.subliminalTitle || 'feed note')}</strong>
                  <span class="meta">${escapeHtml(post.category)}${post.timeframe ? ` · ${escapeHtml(post.timeframe)}` : ''}${dateStr ? ` · ${escapeHtml(dateStr)}` : ''}</span>
                </div>
                <p class="body-text">${escapeHtml(post.story)}</p>
                ${img ? `<div class="photo-row"><img src="${img}" alt="feed post attachment" class="thumb" /></div>` : ''}
              </article>
            `;
          })
          .join('');

  const requestsHtml =
    data.customRequests.length === 0
      ? '<p class="empty">no custom subliminal requests submitted.</p>'
      : data.customRequests
          .map((req) => {
            const delivery = safeHref(req.deliveryUrl);
            return `
              <div class="card">
                <div class="card-head">
                  <strong>${escapeHtml(req.topic)}</strong>
                  <span class="meta">${escapeHtml(req.packageTier)} · $${escapeHtml(req.priceUsd)} · ${escapeHtml(req.status)}</span>
                </div>
                <p class="muted">audio bed: ${escapeHtml(req.audioLayer)} · perspective: ${escapeHtml(req.perspective)}</p>
                ${req.details ? `<p class="body-text">${escapeHtml(req.details)}</p>` : ''}
                ${req.creatorNote ? `<p class="muted">creator note: ${escapeHtml(req.creatorNote)}</p>` : ''}
                ${delivery ? `<p class="muted">delivery link: <a href="${delivery}">${delivery}</a></p>` : ''}
              </div>
            `;
          })
          .join('');

  const listenRows =
    listenEntries.length === 0
      ? '<p class="empty">no listen counts recorded yet.</p>'
      : `<ul class="list">${listenEntries
          .sort((a, b) => b[1] - a[1])
          .map(
            ([id, count]) =>
              `<li>${escapeHtml(data.subliminalTitlesById[id] || id)} — ${escapeHtml(count)} listens</li>`,
          )
          .join('')}</ul>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>sweetener account archive — @${escapeHtml(handle)}</title>
  <style>
    :root {
      color-scheme: light;
    }
    * {
      box-sizing: border-box;
    }
    body {
      margin: 0;
      padding: 40px 20px;
      background: #fafafa;
      color: #1c1c1e;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 14px;
      line-height: 1.6;
    }
    main {
      max-width: 820px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #e8e8ea;
      padding: 40px;
    }
    header {
      border-bottom: 1px solid #e8e8ea;
      padding-bottom: 24px;
      margin-bottom: 32px;
      display: flex;
      align-items: center;
      gap: 20px;
      flex-wrap: wrap;
    }
    .avatar {
      width: 68px;
      height: 68px;
      border-radius: 999px;
      object-fit: cover;
      border: 1px solid #e8e8ea;
    }
    h1, h2 {
      font-family: Georgia, "Times New Roman", serif;
      font-weight: 400;
      margin: 0;
      color: #1c1c1e;
    }
    h1 {
      font-size: 28px;
    }
    h2 {
      font-size: 20px;
      margin-bottom: 14px;
      padding-bottom: 8px;
      border-bottom: 1px solid #f2f2f3;
    }
    section {
      margin-bottom: 34px;
    }
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 12px;
      margin-bottom: 32px;
    }
    .stat-box {
      border: 1px solid #e8e8ea;
      padding: 14px 16px;
      background: #fafafa;
    }
    .stat-label {
      font-size: 11px;
      color: #71717a;
      display: block;
    }
    .stat-val {
      font-family: Georgia, "Times New Roman", serif;
      font-size: 22px;
      margin-top: 2px;
      display: block;
    }
    .card {
      border: 1px solid #e8e8ea;
      padding: 16px 18px;
      margin-bottom: 12px;
      background: #ffffff;
    }
    .card-head {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 6px;
    }
    .meta {
      font-size: 12px;
      color: #71717a;
    }
    .muted {
      font-size: 12px;
      color: #52525b;
      margin: 4px 0;
    }
    .body-text {
      white-space: pre-wrap;
      margin: 6px 0 0;
      color: #27272a;
    }
    .empty {
      color: #71717a;
      font-size: 13px;
      font-style: italic;
    }
    .list {
      margin: 8px 0 0;
      padding-left: 18px;
      color: #3f3f46;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      gap: 14px;
    }
    .photo-row {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 12px;
    }
    .thumb {
      max-width: 180px;
      max-height: 180px;
      object-fit: cover;
      border: 1px solid #e8e8ea;
    }
    .vision-img {
      width: 100%;
      height: 160px;
      object-fit: cover;
      border: 1px solid #e8e8ea;
      margin-bottom: 10px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
    }
    th, td {
      border: 1px solid #e8e8ea;
      padding: 8px 10px;
      text-align: left;
    }
    th {
      background: #fafafa;
      font-weight: 500;
      color: #52525b;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      main { border: none; padding: 0; }
    }
  </style>
</head>
<body>
  <main>
    <header>
      ${avatarSrc ? `<img src="${avatarSrc}" alt="${escapeHtml(displayName)}" class="avatar" />` : ''}
      <div>
        <h1>${escapeHtml(displayName)} (@${escapeHtml(handle)})</h1>
        <p class="muted">
          sweetener account archive · exported ${escapeHtml(formatReadableTimestamp(data.exportedAt) || data.exportedAt)}
          ${data.account.email ? ` · ${escapeHtml(data.account.email)}` : ''}
        </p>
        ${data.account.createdAt ? `<p class="meta">account created: ${escapeHtml(formatReadableTimestamp(data.account.createdAt) || data.account.createdAt)}</p>` : ''}
        ${bio ? `<p class="body-text">${escapeHtml(bio)}</p>` : ''}
      </div>
    </header>

    <div class="stats">
      <div class="stat-box">
        <span class="stat-label">tracked listens</span>
        <span class="stat-val">${totalListens}</span>
      </div>
      <div class="stat-box">
        <span class="stat-label">days listened</span>
        <span class="stat-val">${listenedDaysCount}</span>
      </div>
      <div class="stat-box">
        <span class="stat-label">journal entries</span>
        <span class="stat-val">${data.journalEntries.length}</span>
      </div>
      <div class="stat-box">
        <span class="stat-label">playlists</span>
        <span class="stat-val">${data.playlists.length}</span>
      </div>
    </div>

    <section>
      <h2>listening totals</h2>
      ${listenRows}
    </section>

    <section>
      <h2>playlists (${data.playlists.length})</h2>
      ${playlistsHtml}
    </section>

    <section>
      <h2>daily routine calendar (${sortedRoutineLogs.length})</h2>
      ${routineHtml}
    </section>

    <section>
      <h2>manifestation journal (${data.journalEntries.length})</h2>
      ${journalHtml}
    </section>

    <section>
      <h2>vision board (${data.visionItems.length})</h2>
      ${visionHtml}
    </section>

    <section>
      <h2>glow-up milestones (${data.glowUpLogs.length})</h2>
      ${glowUpHtml}
    </section>

    <section>
      <h2>feed posts (${data.communityResults.length})</h2>
      ${postsHtml}
    </section>

    <section>
      <h2>custom subliminal requests (${data.customRequests.length})</h2>
      ${requestsHtml}
    </section>

    <section>
      <h2>connections</h2>
      <p class="muted">followers recorded: ${data.followers.length} · following: ${data.following.length}</p>
    </section>
  </main>
</body>
</html>`;
}

export function buildSubliminalTitleMap(subliminals: Subliminal[]): Record<string, string> {
  const map: Record<string, string> = {};
  subliminals.forEach((s) => {
    map[s.id] = s.title;
  });
  return map;
}
