import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { catchError, of } from 'rxjs';
import * as L from 'leaflet';
import { ReportService, ReportItem, TimelineItem } from '../services/report.service';

@Component({
  selector: 'app-detail-laporan',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './detail-laporan.component.html',
  styleUrl: './detail-laporan.component.css'
})
export class DetailLaporanComponent implements OnInit, OnDestroy {
  report?: ReportItem;
  timelineSteps: TimelineItem[] = [];
  isLoading = true;
  notFoundMessage = '';

  private map?: L.Map;
  private mapTimer?: ReturnType<typeof setTimeout>;

  constructor(
    private route: ActivatedRoute,
    private reportService: ReportService
  ) {}

  ngOnInit(): void {
    const ticketParam = (this.route.snapshot.paramMap.get('ticket') || '').trim();

    if (!ticketParam) {
      this.isLoading = false;
      this.notFoundMessage = 'Nomor tiket laporan tidak ditemukan.';
      return;
    }

    this.reportService
      .getReportByTicketApi(ticketParam)
      .pipe(
        catchError(() =>
          this.reportService.fetchReports().pipe(
            catchError(() => of([] as ReportItem[]))
          )
        )
      )
      .subscribe({
        next: (result) => {
          this.isLoading = false;

          let found: ReportItem | undefined;
          if (Array.isArray(result)) {
            found = result.find(
              r => r.ticket.trim().toLowerCase() === ticketParam.toLowerCase()
            );
          } else {
            found = result;
          }

          if (!found) {
            this.report = undefined;
            this.timelineSteps = [];
            this.notFoundMessage = `Laporan dengan tiket "${ticketParam}" tidak ditemukan.`;
            return;
          }

          this.report = found;
          this.timelineSteps = this.reportService.buildTimeline(found);
          this.notFoundMessage = '';

          this.mapTimer = setTimeout(() => this.initMap(found!), 100);
        },
        error: (err: unknown) => {
          console.error('Gagal memuat detail laporan dari API:', err);
          this.isLoading = false;
          this.notFoundMessage = 'Terjadi kendala saat memuat detail laporan.';
        }
      });
  }

  getStatusBadgeStyle(): { bg: string; color: string; label: string } {
    const status = this.report?.status;
    if (status === 'Selesai') {
      return { bg: '#dcfce7', color: '#166534', label: 'Selesai' };
    }
    if (status === 'Ditolak') {
      return { bg: '#fee2e2', color: '#991b1b', label: 'Ditolak' };
    }
    if (status === 'Diproses') {
      return { bg: '#dbeafe', color: '#1e40af', label: 'Sedang diproses' };
    }
    return { bg: '#f6e4c8', color: '#9a5b00', label: status || 'Menunggu' };
  }

  private initMap(item: ReportItem): void {
    if (item.lat == null || item.lng == null) return;

    const container = document.getElementById('detail-location-map');
    if (!container) return;

    this.map?.remove();
    this.map = L.map(container, {
      zoomControl: false,
      attributionControl: false
    }).setView([item.lat, item.lng], 12);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18
    }).addTo(this.map);

    L.circleMarker([item.lat, item.lng], {
      radius: 9,
      fillColor: '#b84210',
      color: '#ffffff',
      weight: 2.5,
      fillOpacity: 1
    }).addTo(this.map);

    this.map.whenReady(() => {
      setTimeout(() => this.map?.invalidateSize(), 250);
    });
  }

  ngOnDestroy(): void {
    if (this.mapTimer) {
      clearTimeout(this.mapTimer);
    }
    this.map?.remove();
  }
}