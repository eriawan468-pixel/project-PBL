import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { ReportService, ReportItem, TimelineItem } from '../services/report.service';

@Component({
  selector: 'app-lacak',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './lacak.component.html'
})
export class LacakComponent implements OnInit {
  searchTicket = 'LT-0190';
  foundReport?: ReportItem;
  timelineSteps: TimelineItem[] = [];
  recentTickets: string[] = [];
  isLoading = false;
  notFoundMessage = 'Nomor tiket tidak ditemukan.';

  private allReports: ReportItem[] = [];

  constructor(private reportService: ReportService) {}

  ngOnInit(): void {
    this.loadRecentTickets();
    this.loadReportsAndSearch();
  }

  private loadRecentTickets(): void {
    try {
      const raw = localStorage.getItem('lt_recent_tickets');
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        this.recentTickets = Array.from(
          new Set(parsed.filter((t): t is string => typeof t === 'string' && t.trim().length > 0))
        );
      }
    } catch {
      this.recentTickets = [];
    }
  }

  loadReportsAndSearch(): void {
    this.isLoading = true;
    this.reportService.fetchReports().subscribe({
      next: (data) => {
        this.allReports = data;
        this.isLoading = false;
        this.cariTiket();
      },
      error: (err: unknown) => {
        console.error('Gagal mengambil data laporan untuk pelacakan:', err);
        this.isLoading = false;
        this.foundReport = undefined;
        this.timelineSteps = [];
        this.notFoundMessage = 'Gagal memuat data laporan dari server.';
      }
    });
  }

  cariTiket(): void {
    const query = this.searchTicket.trim().toLowerCase();
    if (!query) {
      this.foundReport = undefined;
      this.timelineSteps = [];
      this.notFoundMessage = 'Masukkan nomor tiket terlebih dahulu.';
      return;
    }

    const matched = this.allReports.find(r => r.ticket.trim().toLowerCase() === query);
    this.foundReport = matched;
    this.timelineSteps = matched ? this.reportService.buildTimeline(matched) : [];

    if (!matched) {
      this.notFoundMessage = `Nomor tiket "${this.searchTicket.trim()}" tidak ditemukan.`;
    }
  }

  pilihTiket(ticket: string): void {
    this.searchTicket = ticket;
    this.cariTiket();
  }

  getStatusBadgeClass(status?: string): string {
    if (status === 'Selesai') {
      return 'text-success border-success bg-success-subtle';
    }
    if (status === 'Ditolak') {
      return 'text-danger border-danger bg-danger-subtle';
    }
    if (status === 'Diproses') {
      return 'text-primary border-primary bg-primary-subtle';
    }
    return 'text-warning-emphasis border-warning bg-warning-subtle';
  }
}