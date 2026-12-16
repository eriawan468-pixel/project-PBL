import { Component, OnInit, AfterViewInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';
import * as L from 'leaflet';
import { ReportService, ReportItem } from '../services/report.service';
import { WargaProfilComponent, WargaNavTab } from '../warga/warga-profil.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, WargaProfilComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css'
})
export class HomeComponent implements OnInit, AfterViewInit, OnDestroy {
  reports: ReportItem[] = [];
  activeTab: 'beranda' | 'laporan' | 'notifikasi' | 'profil' = 'beranda';
  mapExpanded = false;
  showNotifications = false;
  wargaName = 'Budi';
  wargaEmail = 'budi@mail.com';
  ticketQuery = '';
  searchError = '';
  isSearchingTicket = false;

  private map?: L.Map;
  private markerLayer?: L.LayerGroup;

  constructor(
    private reportService: ReportService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.syncWargaProfile();
    this.loadReports();
  }

  private syncWargaProfile(): void {
    try {
      const raw = localStorage.getItem('warga_profile');
      if (!raw) {
        this.wargaName = 'Budi';
        this.wargaEmail = 'budi@mail.com';
        return;
      }
      const parsed = JSON.parse(raw) as { name?: string; email?: string };
      const firstWord = (parsed.name || 'Budi').trim().split(/\s+/)[0];
      this.wargaName = firstWord || 'Budi';
      this.wargaEmail = (parsed.email || '').trim().toLowerCase();
    } catch {
      this.wargaName = 'Budi';
      this.wargaEmail = 'budi@mail.com';
    }
  }

  private loadReports(): void {
    this.reportService.fetchReports().subscribe({
      next: (data) => {
        this.reports = data.filter(r => r.status !== 'Ditolak');
        this.renderMarkers();
      },
      error: (err: unknown) => {
        console.error('Gagal memuat data laporan di HomeComponent:', err);
        this.reports = [];
        this.renderMarkers();
      }
    });
  }

  get myReports(): ReportItem[] {
    if (!this.wargaEmail) {
      return [];
    }
    return this.reports.filter(r => {
      const repEmail = String((r as unknown as { reporterEmail?: string }).reporterEmail || '')
        .trim()
        .toLowerCase();
      return repEmail === this.wargaEmail;
    });
  }

  get myDiprosesCount(): number {
    return this.myReports.filter(r => r.status === 'Diproses').length;
  }

  get mySelesaiCount(): number {
    return this.myReports.filter(r => r.status === 'Selesai').length;
  }

  get countHariIni(): number {
    return this.myReports.length;
  }

  get countDiproses(): number {
    return this.myDiprosesCount;
  }

  get countSelesai(): number {
    return this.mySelesaiCount;
  }

  get unreadNotifications(): number {
    return this.myReports.filter(r => r.status === 'Diproses' || r.status === 'Menunggu').length;
  }

  get displayReports(): ReportItem[] {
    if (this.activeTab === 'laporan') {
      return this.myReports;
    }
    return this.reports.slice(0, 4);
  }

  setTab(tab: 'beranda' | 'laporan' | 'notifikasi' | 'profil'): void {
    this.showNotifications = tab === 'notifikasi';
    this.activeTab = tab === 'notifikasi' ? 'beranda' : tab;
    this.syncWargaProfile();

    if (this.activeTab !== 'profil') {
      setTimeout(() => {
        this.initOrRefreshMap();
        if (this.activeTab === 'laporan') {
          document.querySelector('.lt-recent-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 50);
    } else {
      this.destroyMap();
    }
  }

  toggleNotifikasi(): void {
    this.activeTab = 'beranda';
    this.showNotifications = !this.showNotifications;
    setTimeout(() => {
      this.map?.invalidateSize();
    }, 50);
  }

  onProfilTabChange(tab: WargaNavTab): void {
    if (tab === 'beranda') {
      this.setTab('beranda');
    } else if (tab === 'laporan-saya') {
      this.setTab('laporan');
    }
  }

  toggleMapSize(): void {
    this.mapExpanded = !this.mapExpanded;
    setTimeout(() => {
      this.map?.invalidateSize();
    }, 150);
  }

  cariTiket(): void {
    const clean = this.ticketQuery.trim();
    if (!clean) {
      this.searchError = 'Masukkan nomor tiket, misalnya LT-0190.';
      return;
    }

    this.isSearchingTicket = true;
    this.searchError = '';

    this.reportService.fetchReports().subscribe({
      next: (allReports) => {
        this.isSearchingTicket = false;
        const found = allReports.find(
          r => r.ticket.trim().toLowerCase() === clean.toLowerCase()
        );

        if (found) {
          this.searchError = '';
          this.router.navigate(['/detail', found.ticket]);
        } else {
          this.searchError = `Tiket "${clean.toUpperCase()}" tidak ditemukan.`;
        }
      },
      error: (err: unknown) => {
        console.error('Gagal mencari tiket ke API:', err);
        this.isSearchingTicket = false;
        this.searchError = 'Gagal memuat data tiket dari server.';
      }
    });
  }

  getCategoryStyle(category: string): { iconBg: string; iconColor: string } {
    const cat = (category || '').toLowerCase();
    if (cat.includes('banjir')) return { iconBg: '#dce7ff', iconColor: '#2563eb' };
    if (cat.includes('erupsi') || cat.includes('lahar')) return { iconBg: '#fde4d8', iconColor: '#b84210' };
    if (cat.includes('longsor')) return { iconBg: '#fef0c7', iconColor: '#b45309' };
    if (cat.includes('gempa')) return { iconBg: '#fee2e2', iconColor: '#dc2626' };
    return { iconBg: '#dcfce7', iconColor: '#15803d' };
  }

  getStatusStyle(status: string): { bg: string; color: string } {
    if (status === 'Selesai') return { bg: '#dcfce7', color: '#15803d' };
    if (status === 'Diproses') return { bg: '#fde7dc', color: '#c2591c' };
    return { bg: '#fef3c7', color: '#9a6700' };
  }

  private getMarkerColor(category: string): string {
    const cat = (category || '').toLowerCase();
    if (cat.includes('erupsi') || cat.includes('lahar')) return '#b84210';
    if (cat.includes('banjir')) return '#2563eb';
    if (cat.includes('longsor')) return '#d97706';
    if (cat.includes('gempa')) return '#dc2626';
    return '#1d5c4c';
  }

  private initOrRefreshMap(): void {
    const mapEl = document.getElementById('home-map');
    if (!mapEl) return;

    if (!this.map) {
      this.map = L.map('home-map', {
        zoomControl: false,
        attributionControl: false
      }).setView([-8.165, 113.11], 11);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18
      }).addTo(this.map);

      this.markerLayer = L.layerGroup().addTo(this.map);
    } else {
      this.map.invalidateSize();
    }

    this.renderMarkers();
  }

  private destroyMap(): void {
    if (this.map) {
      this.map.remove();
      this.map = undefined;
      this.markerLayer = undefined;
    }
  }

  ngAfterViewInit(): void {
    if (this.activeTab !== 'profil') {
      this.initOrRefreshMap();
    }
  }

  private renderMarkers(): void {
    if (!this.map || !this.markerLayer) return;
    this.markerLayer.clearLayers();

    this.reports.forEach(item => {
      if (item.lat == null || item.lng == null) return;

      const color = this.getMarkerColor(item.category);
      L.circleMarker([item.lat, item.lng], {
        radius: 7,
        fillColor: color,
        color: '#ffffff',
        weight: 2,
        fillOpacity: 1
      })
        .bindPopup(`<b>${item.title}</b><br><small>${item.kecamatan} · ${item.status}</small>`)
        .addTo(this.markerLayer!);
    });
  }

  ngOnDestroy(): void {
    this.destroyMap();
  }
}