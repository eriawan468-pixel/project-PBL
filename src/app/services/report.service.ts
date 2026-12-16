import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, of, tap } from 'rxjs';

export type ReportStatus = 'Menunggu' | 'Diproses' | 'Selesai' | 'Ditolak';

export interface TimelineItem {
  title: string;
  detail: string;
  state: 'done' | 'active' | 'pending';
}

export interface ActiveWargaProfile {
  name: string;
  email: string;
  phone?: string;
  role?: string;
}

export interface ReportItem {
  id?: number;
  ticket: string;
  title: string;
  category: string;
  kecamatan: string;
  description: string;
  date: string;
  timeLabel?: string | null;
  lat: number;
  lng: number;
  status: ReportStatus | string;
  note?: string | null;
  photoUrl?: string | null;
  reporterName?: string | null;
  reporterEmail?: string | null;
  createdAt?: string;
  timeline?: TimelineItem[];
}

export interface CreateReportPayload {
  title: string;
  category: string;
  kecamatan: string;
  description: string;
  date: string;
  lat: number;
  lng: number;
  photoUrl?: string | null;
  reporterName?: string | null;
  reporterEmail?: string | null;
}

export interface UpdateReportStatusPayload {
  status: ReportStatus;
  note: string;
}

const REPORT_API_BASE_URL: string =
  typeof window !== 'undefined' && window.location?.hostname
    ? `http://${window.location.hostname}:8080/api/reports`
    : 'http://localhost:8080/api/reports';

export const REPORT_API_CONFIG = {
  baseUrl: REPORT_API_BASE_URL,
  endpoints: {
    collection: () => '',
    byTicket: (ticket: string) => `/${encodeURIComponent(ticket.trim())}`,
    statusByTicket: (ticket: string) => `/${encodeURIComponent(ticket.trim())}/status`,
    byId: (id: number) => `/by-id/${id}`,
  },
} as const;

const LOCAL_REPORTS_STORAGE_KEY = 'lt_warga_reports_v1';
const WARGA_PROFILE_STORAGE_KEY = 'warga_profile';

@Injectable({
  providedIn: 'root',
})
export class ReportService {
  private readonly baseUrl: string = REPORT_API_CONFIG.baseUrl;

  constructor(private http: HttpClient) {}

  private buildUrl(path: string): string {
    return `${this.baseUrl}${path}`;
  }

  getActiveWargaProfile(): ActiveWargaProfile {
    try {
      const raw = localStorage.getItem(WARGA_PROFILE_STORAGE_KEY);
      if (!raw) {
        return {
          name: 'Budi Warga',
          email: 'budi@mail.com',
          phone: '08123456789',
          role: 'Warga',
        };
      }
      const parsed = JSON.parse(raw) as Partial<ActiveWargaProfile>;
      return {
        name: (parsed.name || 'Budi Warga').trim(),
        email: (parsed.email || 'budi@mail.com').trim(),
        phone: (parsed.phone || '08123456789').trim(),
        role: (parsed.role || 'Warga').trim(),
      };
    } catch {
      return {
        name: 'Budi Warga',
        email: 'budi@mail.com',
        phone: '08123456789',
        role: 'Warga',
      };
    }
  }

  private readLocalReports(): ReportItem[] {
    try {
      const raw = localStorage.getItem(LOCAL_REPORTS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private writeLocalReports(reports: ReportItem[]): void {
    try {
      localStorage.setItem(LOCAL_REPORTS_STORAGE_KEY, JSON.stringify(reports));
    } catch {
      // Abaikan jika localStorage penuh atau tidak tersedia
    }
  }

  private generateTicket(): string {
    const now = new Date();
    const ymd = now.toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `LT-${ymd}-${rand}`;
  }

  fetchReports(): Observable<ReportItem[]> {
    const localReports = this.readLocalReports();
    const localByTicket = new Map<string, ReportItem>(
      localReports.map((r) => [r.ticket, r])
    );

    const normalizeItem = (item: ReportItem): ReportItem => {
      const localMatch = localByTicket.get(item.ticket);
      return {
        ...item,
        reporterName: item.reporterName || localMatch?.reporterName || null,
        reporterEmail: item.reporterEmail || localMatch?.reporterEmail || null,
      };
    };

    return this.http
      .get<ReportItem[]>(this.buildUrl(REPORT_API_CONFIG.endpoints.collection()))
      .pipe(
        map((apiReports) => {
          const safeApi = Array.isArray(apiReports)
            ? apiReports.map(normalizeItem)
            : [];
          const apiTickets = new Set(safeApi.map((item) => item.ticket));
          const merged = [
            ...localReports
              .filter((item) => !apiTickets.has(item.ticket))
              .map(normalizeItem),
            ...safeApi,
          ];
          return merged;
        }),
        catchError(() => of(localReports.map(normalizeItem)))
      );
  }

  getReportByTicketApi(ticket: string): Observable<ReportItem> {
    const localMatch = this.readLocalReports().find((r) => r.ticket === ticket);

    return this.http
      .get<ReportItem>(this.buildUrl(REPORT_API_CONFIG.endpoints.byTicket(ticket)))
      .pipe(
        map((item) => ({
          ...item,
          reporterName: item.reporterName || localMatch?.reporterName || null,
          reporterEmail: item.reporterEmail || localMatch?.reporterEmail || null,
        })),
        catchError(() => {
          if (localMatch) {
            return of(localMatch);
          }
          throw new Error(`Laporan dengan tiket ${ticket} tidak ditemukan.`);
        })
      );
  }

  createReport(payload: CreateReportPayload): Observable<ReportItem> {
    const activeProfile = this.getActiveWargaProfile();
    const enrichedPayload: CreateReportPayload = {
      ...payload,
      reporterName: payload.reporterName?.trim() || activeProfile.name,
      reporterEmail: payload.reporterEmail?.trim() || activeProfile.email,
    };

    return this.http
      .post<ReportItem>(
        this.buildUrl(REPORT_API_CONFIG.endpoints.collection()),
        enrichedPayload
      )
      .pipe(
        map((created) => ({
          ...created,
          reporterName: created.reporterName || enrichedPayload.reporterName || null,
          reporterEmail: created.reporterEmail || enrichedPayload.reporterEmail || null,
        })),
        tap((created) => {
          const current = this.readLocalReports();
          const filtered = current.filter((item) => item.ticket !== created.ticket);
          this.writeLocalReports([created, ...filtered]);
        }),
        catchError(() => {
          const nowIso = new Date().toISOString();
          const fallbackItem: ReportItem = {
            id: Date.now(),
            ticket: this.generateTicket(),
            title: enrichedPayload.title,
            category: enrichedPayload.category,
            kecamatan: enrichedPayload.kecamatan,
            description: enrichedPayload.description,
            date: enrichedPayload.date,
            timeLabel: enrichedPayload.date,
            lat: enrichedPayload.lat,
            lng: enrichedPayload.lng,
            status: 'Menunggu',
            note: null,
            photoUrl: enrichedPayload.photoUrl ?? null,
            reporterName: enrichedPayload.reporterName ?? null,
            reporterEmail: enrichedPayload.reporterEmail ?? null,
            createdAt: nowIso,
          };

          const current = this.readLocalReports();
          this.writeLocalReports([fallbackItem, ...current]);
          return of(fallbackItem);
        })
      );
  }

  patchStatus(ticket: string, status: ReportStatus, note?: string): Observable<ReportItem> {
    const body: UpdateReportStatusPayload = {
      status,
      note: note ?? '',
    };

    return this.http
      .patch<ReportItem>(
        this.buildUrl(REPORT_API_CONFIG.endpoints.statusByTicket(ticket)),
        body
      )
      .pipe(
        tap((updated) => {
          const current = this.readLocalReports();
          const nextList = current.map((item) =>
            item.ticket === ticket
              ? {
                  ...item,
                  ...updated,
                  reporterName: updated.reporterName || item.reporterName || null,
                  reporterEmail: updated.reporterEmail || item.reporterEmail || null,
                }
              : item
          );
          this.writeLocalReports(nextList);
        }),
        catchError(() => {
          const current = this.readLocalReports();
          let updatedItem: ReportItem | undefined;
          const nextList = current.map((item) => {
            if (item.ticket === ticket) {
              updatedItem = {
                ...item,
                status,
                note: note ?? item.note ?? null,
              };
              return updatedItem;
            }
            return item;
          });
          this.writeLocalReports(nextList);
          return of(
            updatedItem ?? {
              ticket,
              title: '',
              category: '',
              kecamatan: '',
              description: '',
              date: '',
              lat: 0,
              lng: 0,
              status,
              note: note ?? '',
            }
          );
        })
      );
  }

  updateStatus(ticket: string, status: ReportStatus, note?: string): Observable<ReportItem> {
    return this.patchStatus(ticket, status, note);
  }

  deleteReport(ticket: string): Observable<void> {
    return this.http
      .delete<void>(this.buildUrl(REPORT_API_CONFIG.endpoints.byTicket(ticket)))
      .pipe(
        tap(() => {
          const nextList = this.readLocalReports().filter((item) => item.ticket !== ticket);
          this.writeLocalReports(nextList);
        }),
        catchError(() => {
          const nextList = this.readLocalReports().filter((item) => item.ticket !== ticket);
          this.writeLocalReports(nextList);
          return of(void 0);
        })
      );
  }

  deleteReportById(id: number): Observable<void> {
    return this.http
      .delete<void>(this.buildUrl(REPORT_API_CONFIG.endpoints.byId(id)))
      .pipe(
        tap(() => {
          const nextList = this.readLocalReports().filter((item) => item.id !== id);
          this.writeLocalReports(nextList);
        }),
        catchError(() => {
          const nextList = this.readLocalReports().filter((item) => item.id !== id);
          this.writeLocalReports(nextList);
          return of(void 0);
        })
      );
  }

  buildTimeline(report: ReportItem): TimelineItem[] {
    if (report.timeline && report.timeline.length > 0) {
      return report.timeline;
    }

    const baseDate = report.timeLabel || report.date || '';
    if (report.status === 'Diproses') {
      return [
        { title: 'Laporan diterima', detail: baseDate, state: 'done' },
        { title: 'Terverifikasi petugas', detail: 'Sudah diverifikasi', state: 'done' },
        { title: 'Sedang diproses', detail: report.note || 'Tim lapangan menuju lokasi', state: 'active' },
        { title: 'Selesai', detail: '', state: 'pending' },
      ];
    }

    if (report.status === 'Selesai') {
      return [
        { title: 'Laporan diterima', detail: baseDate, state: 'done' },
        { title: 'Terverifikasi petugas', detail: 'Sudah diverifikasi', state: 'done' },
        { title: 'Sedang diproses', detail: 'Penanganan selesai', state: 'done' },
        { title: 'Selesai', detail: report.note || 'Kasus ditutup', state: 'done' },
      ];
    }

    if (report.status === 'Ditolak') {
      return [
        { title: 'Laporan diterima', detail: baseDate, state: 'done' },
        { title: 'Ditolak petugas', detail: report.note || 'Laporan ditolak', state: 'active' },
      ];
    }

    return [
      { title: 'Laporan diterima', detail: baseDate, state: 'done' },
      { title: 'Terverifikasi petugas', detail: 'Menunggu pemeriksaan', state: 'pending' },
      { title: 'Sedang diproses', detail: '', state: 'pending' },
      { title: 'Selesai', detail: '', state: 'pending' },
    ];
  }
}