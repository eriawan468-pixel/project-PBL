import { Component, OnInit, AfterViewInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';
import * as L from 'leaflet';
import { ReportService, ReportItem, ReportStatus } from '../services/report.service';
import { LUMAJANG_DISTRICTS } from '../data/lumajang-districts';

export interface KecamatanStatRow {
  kecamatan: string;
  total: number;
  diproses: number;
  selesai: number;
}

export interface CategoryStatRow {
  category: string;
  count: number;
  percent: number;
  color: string;
}

export interface LocationMarkerDetail {
  ticket: string;
  title: string;
  category: string;
  kecamatan: string;
  status: string;
  dateLabel: string;
  description: string;
  photoUrl?: string | null;
  lat: number;
  lng: number;
}

export type AdminMenuTab = 'dashboard' | 'laporan' | 'kategori' | 'pengguna' | 'statistik';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './admin.component.html',
  styleUrl: './admin.component.css'
})
export class AdminComponent implements OnInit, AfterViewInit, OnDestroy {
  activeMenu: AdminMenuTab = 'dashboard';
  statusFilter: 'Semua' | 'Menunggu' | 'Diproses' | 'Selesai' | 'Ditolak' = 'Semua';

  readonly districts = LUMAJANG_DISTRICTS;
  readonly categoryPalette: Record<string, string> = {
    'Banjir': '#2563eb',
    'Longsor': '#b84210',
    'Erupsi / Lahar': '#eab308',
    'Kebakaran': '#1d5c4c',
    'Gempa': '#dc2626',
    'Lainnya': '#64748b'
  };

  readonly todayFormatted = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(new Date());

  reports: ReportItem[] = [];
  selectedReport?: ReportItem;
  selectedLocationDetail?: LocationMarkerDetail;
  isFullMapOpen = false;
  adminNote = '';
  isUpdating = false;
  isDeleting = false;

  private mainMap?: L.Map;
  private mainMarkers?: L.LayerGroup;
  private verifyMap?: L.Map;
  private fullVerifyMap?: L.Map;

  constructor(
    private reportService: ReportService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadReports();
  }

  loadReports(): void {
    this.reportService.fetchReports().subscribe({
      next: (data) => {
        this.reports = data;

        if (data.length === 0) {
          this.selectedReport = undefined;
          this.selectedLocationDetail = undefined;
          this.closeFullMapModal();
          this.adminNote = '';
        } else if (!this.selectedReport) {
          this.selectReport(data[0]);
        } else {
          const updated = data.find(r => r.ticket === this.selectedReport!.ticket);
          this.selectReport(updated || data[0]);
        }

        this.renderMainMarkers();
      },
      error: (err: unknown) => {
        console.error('Gagal memuat data laporan di AdminComponent:', err);
      }
    });
  }

  get totalLaporanMasuk(): number {
    return this.reports.length;
  }

  get totalMenunggu(): number {
    return this.reports.filter(r => r.status === 'Menunggu').length;
  }

  get totalDiproses(): number {
    return this.reports.filter(r => r.status === 'Diproses').length;
  }

  get totalSelesai(): number {
    return this.reports.filter(r => r.status === 'Selesai').length;
  }

  get totalDitolak(): number {
    return this.reports.filter(r => r.status === 'Ditolak').length;
  }

  get selesaiPercent(): number {
    if (this.totalLaporanMasuk === 0) return 0;
    return Math.round((this.totalSelesai / this.totalLaporanMasuk) * 100);
  }

  getFilterCount(status: string): number {
    if (status === 'Semua') return this.reports.length;
    return this.reports.filter(r => r.status === status).length;
  }

  getStatusChipStyle(status: string): { bg: string; color: string } {
    if (status === 'Selesai') return { bg: '#dcfce7', color: '#15803d' };
    if (status === 'Diproses') return { bg: '#dbeafe', color: '#1d4ed8' };
    if (status === 'Ditolak') return { bg: '#fee2e2', color: '#b91c1c' };
    return { bg: '#fef3c7', color: '#b45309' };
  }

  get filteredReports(): ReportItem[] {
    if (this.statusFilter === 'Semua') {
      return this.reports;
    }
    return this.reports.filter(r => r.status === this.statusFilter);
  }

  get kecamatanStats(): KecamatanStatRow[] {
    return this.districts.map((kecamatan) => {
      const items = this.reports.filter(r => r.kecamatan === kecamatan);
      return {
        kecamatan,
        total: items.length,
        diproses: items.filter(r => r.status === 'Diproses').length,
        selesai: items.filter(r => r.status === 'Selesai').length
      };
    });
  }

  get categoryStats(): CategoryStatRow[] {
    const categories = ['Banjir', 'Longsor', 'Erupsi / Lahar', 'Kebakaran', 'Gempa', 'Lainnya'];
    const rawCounts = categories.map((category) => ({
      category,
      count: this.reports.filter(r => r.category === category).length,
      color: this.categoryPalette[category] || '#1d5c4c'
    }));

    const maxCount = Math.max(...rawCounts.map(c => c.count), 1);

    return rawCounts.map((item) => ({
      ...item,
      percent: item.count === 0 ? 0 : Math.max(8, Math.round((item.count / maxCount) * 100))
    }));
  }

  selectMenu(menu: AdminMenuTab): void {
    this.activeMenu = menu;
    if (menu !== 'laporan') {
      this.closeFullMapModal();
    }
    setTimeout(() => {
      if (menu === 'dashboard') {
        this.initMainMap();
      }
      if (menu === 'laporan' && this.selectedReport) {
        this.initVerifyMap(this.selectedReport);
      }
    }, 100);
  }

  selectReport(item: ReportItem): void {
    this.selectedReport = item;
    this.selectedLocationDetail = undefined;
    this.closeFullMapModal();
    this.adminNote = item.note || '';
    if (this.activeMenu === 'laporan') {
      setTimeout(() => this.initVerifyMap(item), 100);
    }
  }

  openFullMapDetail(item: ReportItem): void {
    if (item.lat == null || item.lng == null) return;

    this.selectedLocationDetail = {
      ticket: item.ticket,
      title: item.title,
      category: item.category,
      kecamatan: item.kecamatan || '-',
      status: String(item.status),
      dateLabel: item.timeLabel || item.date || '-',
      description: item.description || '-',
      photoUrl: item.photoUrl || null,
      lat: Number(item.lat),
      lng: Number(item.lng)
    };

    this.isFullMapOpen = true;
    setTimeout(() => this.initFullVerifyMap(this.selectedLocationDetail!), 120);
  }

  closeFullMapModal(): void {
    this.isFullMapOpen = false;
    this.fullVerifyMap?.remove();
    this.fullVerifyMap = undefined;
  }

  centerFullMap(): void {
    if (!this.fullVerifyMap || !this.selectedLocationDetail) return;
    this.fullVerifyMap.setView(
      [this.selectedLocationDetail.lat, this.selectedLocationDetail.lng],
      15
    );
  }

  copyCoordinates(detail: LocationMarkerDetail): void {
    const coordsText = `${detail.lat.toFixed(6)}, ${detail.lng.toFixed(6)}`;
    navigator.clipboard?.writeText(coordsText).catch(() => {
      // Abaikan jika clipboard diblokir browser
    });
  }

  updateStatus(newStatus: ReportStatus): void {
    if (!this.selectedReport || this.isUpdating || this.isDeleting) return;

    let finalNote = this.adminNote.trim();
    if (newStatus === 'Selesai' && !finalNote) {
      finalNote = 'Penanganan di lapangan telah selesai.';
      this.adminNote = finalNote;
    }

    this.isUpdating = true;
    this.reportService.updateStatus(this.selectedReport.ticket, newStatus, finalNote).subscribe({
      next: () => {
        this.isUpdating = false;
        this.loadReports();
      },
      error: (err: unknown) => {
        console.error('Gagal memperbarui status laporan:', err);
        this.isUpdating = false;
      }
    });
  }

  deleteSelectedReport(): void {
    if (!this.selectedReport || this.isDeleting || this.isUpdating) return;

    const target = this.selectedReport;
    const cleanTicket = target.ticket.trim();
    const confirmed = window.confirm(`Hapus permanen laporan ${cleanTicket} (${target.title})?`);
    if (!confirmed) return;

    this.isDeleting = true;

    const onDeleted = () => {
      this.isDeleting = false;
      this.reports = this.reports.filter(r => r.ticket !== target.ticket);
      this.selectedReport = this.reports[0];
      this.selectedLocationDetail = undefined;
      this.closeFullMapModal();
      this.adminNote = this.selectedReport?.note || '';
      this.renderMainMarkers();
      if (this.activeMenu === 'laporan' && this.selectedReport) {
        setTimeout(() => this.initVerifyMap(this.selectedReport!), 100);
      }
      this.loadReports();
    };

    const deleteByTicket$ = () => {
      this.reportService.deleteReport(cleanTicket).subscribe({
        next: onDeleted,
        error: (err: unknown) => {
          console.error('Gagal menghapus laporan:', err);
          this.isDeleting = false;
          alert('Gagal menghapus laporan di server. Periksa koneksi atau respons API.');
        }
      });
    };

    if (target.id != null) {
      this.reportService.deleteReportById(target.id).subscribe({
        next: onDeleted,
        error: () => deleteByTicket$()
      });
    } else {
      deleteByTicket$();
    }
  }

  logout(): void {
    this.router.navigate(['/admin/login']);
  }

  ngAfterViewInit(): void {
    setTimeout(() => {
      if (this.activeMenu === 'dashboard') {
        this.initMainMap();
      }
    }, 100);
  }

  private initMainMap(): void {
    const el = document.getElementById('admin-main-map');
    if (!el) return;

    this.mainMap?.remove();
    this.mainMap = L.map(el).setView([-8.1335, 113.2246], 11);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18
    }).addTo(this.mainMap);

    this.mainMarkers = L.layerGroup().addTo(this.mainMap);
    this.renderMainMarkers();

    this.mainMap.whenReady(() => {
      setTimeout(() => this.mainMap?.invalidateSize(), 200);
    });
  }

  private renderMainMarkers(): void {
    if (!this.mainMap || !this.mainMarkers) return;
    this.mainMarkers.clearLayers();

    this.reports
      .filter(r => r.status !== 'Ditolak' && r.lat != null && r.lng != null)
      .forEach(item => {
        const color = item.status === 'Selesai' ? '#1d5c4c' : '#2563eb';
        L.circleMarker([item.lat!, item.lng!], {
          radius: 8,
          fillColor: color,
          color: '#ffffff',
          weight: 2,
          fillOpacity: 1
        })
          .bindPopup(`<b>${item.ticket}</b><br>${item.title} (${item.status})`)
          .addTo(this.mainMarkers!);
      });
  }

  private initVerifyMap(item: ReportItem): void {
    if (item.lat == null || item.lng == null) return;
    const el = document.getElementById('admin-verify-map');
    if (!el) return;

    this.verifyMap?.remove();
    this.verifyMap = L.map(el, {
      zoomControl: false,
      attributionControl: false
    }).setView([item.lat, item.lng], 13);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18
    }).addTo(this.verifyMap);

    const marker = L.circleMarker([item.lat, item.lng], {
      radius: 8,
      fillColor: '#b84210',
      color: '#ffffff',
      weight: 2,
      fillOpacity: 1
    }).addTo(this.verifyMap);

    marker.on('click', () => {
      this.openFullMapDetail(item);
    });

    this.verifyMap.whenReady(() => {
      setTimeout(() => this.verifyMap?.invalidateSize(), 200);
    });
  }

  private initFullVerifyMap(detail: LocationMarkerDetail): void {
    const el = document.getElementById('admin-full-verify-map');
    if (!el) return;

    this.fullVerifyMap?.remove();
    this.fullVerifyMap = L.map(el).setView([detail.lat, detail.lng], 15);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19
    }).addTo(this.fullVerifyMap);

    const popupHtml = `
      <div style="font-size: 12px; line-height: 1.45;">
        <div style="font-weight: 700; margin-bottom: 2px;">${detail.title || detail.ticket}</div>
        <div><strong>Kecamatan:</strong> ${detail.kecamatan}</div>
        <div><strong>Koordinat:</strong> ${detail.lat.toFixed(6)}, ${detail.lng.toFixed(6)}</div>
        <div><strong>Tanggal:</strong> ${detail.dateLabel}</div>
      </div>
    `;

    L.circleMarker([detail.lat, detail.lng], {
      radius: 10,
      fillColor: '#b84210',
      color: '#ffffff',
      weight: 2.5,
      fillOpacity: 1
    })
      .bindPopup(popupHtml)
      .addTo(this.fullVerifyMap)
      .openPopup();

    this.fullVerifyMap.whenReady(() => {
      setTimeout(() => this.fullVerifyMap?.invalidateSize(), 200);
    });
  }

  ngOnDestroy(): void {
    this.mainMap?.remove();
    this.verifyMap?.remove();
    this.fullVerifyMap?.remove();
  }
}