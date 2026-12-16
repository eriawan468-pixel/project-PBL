import { Component, AfterViewInit, OnDestroy, ElementRef, ViewChild, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';
import * as L from 'leaflet';
import { CreateReportPayload, ReportService } from '../services/report.service';
import { LUMAJANG_DISTRICTS } from '../data/lumajang-districts';

@Component({
  selector: 'app-report-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './report-form.component.html',
  styleUrl: './report-form.component.css'
})
export class ReportFormComponent implements AfterViewInit, OnDestroy {
  @ViewChild('mapContainer') mapContainer?: ElementRef<HTMLDivElement>;

  reportForm: FormGroup;
  categories = ['Erupsi / Lahar', 'Banjir', 'Longsor', 'Gempa', 'Lainnya'];
  kecamatanList = LUMAJANG_DISTRICTS;

  photoPreview?: string;
  gpsStatus = '';
  isSubmitting = false;
  submitError = '';

  private map?: L.Map;
  private marker?: L.CircleMarker;
  private resizeObserver?: ResizeObserver;
  private timers: Array<ReturnType<typeof setTimeout>> = [];

  constructor(
    private fb: FormBuilder,
    private reportService: ReportService,
    private router: Router
  ) {
    const today = new Date().toISOString().slice(0, 10);

    this.reportForm = this.fb.group({
      category: ['Erupsi / Lahar', Validators.required],
      title: ['', Validators.required],
      description: ['', Validators.required],
      date: [today, Validators.required],
      kecamatan: ['Candipuro', Validators.required],
      lat: [-8.1234, Validators.required],
      lng: [113.2201, Validators.required]
    });
  }

  selectCategory(cat: string): void {
    this.reportForm.patchValue({ category: cat });
  }

  getCategoryPillStyle(cat: string, isActive: boolean): { bg: string; color: string } {
    if (isActive) {
      return { bg: '#b84410', color: '#ffffff' };
    }
    if (cat.includes('Banjir')) return { bg: '#dce7ff', color: '#2563eb' };
    if (cat.includes('Longsor')) return { bg: '#fef0c7', color: '#b45309' };
    if (cat.includes('Gempa')) return { bg: '#fee2e2', color: '#dc2626' };
    return { bg: '#e3f1ed', color: '#1b6b59' };
  }

  onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      this.photoPreview = reader.result as string;
      this.refreshMapSize();
    };
    reader.readAsDataURL(file);
  }

  ngAfterViewInit(): void {
    const initLat = this.reportForm.value.lat;
    const initLng = this.reportForm.value.lng;

    this.map = L.map('form-map', {
      zoomControl: false,
      attributionControl: false
    }).setView([initLat, initLng], 12);

    const tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18
    });

    tiles.on('load', () => {
      this.map?.invalidateSize({ animate: false });
    });

    tiles.addTo(this.map);

    this.marker = L.circleMarker([initLat, initLng], {
      radius: 9,
      fillColor: '#b84210',
      color: '#ffffff',
      weight: 2.5,
      fillOpacity: 1
    }).addTo(this.map);

    this.map.on('click', (e: L.LeafletMouseEvent) => {
      this.setLocation(e.latlng.lat, e.latlng.lng, 'Lokasi dipilih dari peta');
    });

    if (typeof ResizeObserver !== 'undefined' && this.mapContainer?.nativeElement) {
      this.resizeObserver = new ResizeObserver(() => {
        this.map?.invalidateSize({ animate: false });
      });
      this.resizeObserver.observe(this.mapContainer.nativeElement);
    }

    this.refreshMapSize();
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    this.refreshMapSize();
  }

  private refreshMapSize(): void {
    this.timers.forEach(timer => clearTimeout(timer));
    this.timers = [];

    requestAnimationFrame(() => {
      this.map?.invalidateSize({ animate: false });
    });

    [150, 400, 900].forEach(delay => {
      const t = setTimeout(() => {
        this.map?.invalidateSize({ animate: false });
      }, delay);
      this.timers.push(t);
    });
  }

  setLocation(lat: number, lng: number, label = ''): void {
    const roundedLat = Number(lat.toFixed(4));
    const roundedLng = Number(lng.toFixed(4));

    this.reportForm.patchValue({ lat: roundedLat, lng: roundedLng });
    this.marker?.setLatLng([roundedLat, roundedLng]);
    this.map?.setView([roundedLat, roundedLng], 13);
    this.refreshMapSize();
    if (label) {
      this.gpsStatus = label;
    }
  }

  useMyGps(): void {
    if (!navigator.geolocation) {
      this.gpsStatus = 'GPS tidak didukung browser ini';
      return;
    }

    this.gpsStatus = 'Mengambil lokasi GPS...';
    navigator.geolocation.getCurrentPosition(
      pos => {
        this.setLocation(
          pos.coords.latitude,
          pos.coords.longitude,
          `GPS aktif (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`
        );
      },
      () => {
        this.gpsStatus = 'Izin lokasi ditolak, klik peta untuk menandai lokasi';
      }
    );
  }

  onSubmit(): void {
    if (this.reportForm.invalid || this.isSubmitting) {
      this.reportForm.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;
    this.submitError = '';

    const activeProfile = this.reportService.getActiveWargaProfile();

    const payload: CreateReportPayload = {
      ...this.reportForm.value,
      photoUrl: this.photoPreview || null,
      reporterName: activeProfile.name,
      reporterEmail: activeProfile.email,
    };

    this.reportService.createReport(payload).subscribe({
      next: (created) => {
        this.isSubmitting = false;
        this.router.navigate(['/detail', created.ticket]);
      },
      error: (err) => {
        console.error('Gagal mengirim laporan:', err);
        this.isSubmitting = false;
        this.submitError = 'Gagal mengirim laporan. Periksa koneksi backend lalu coba lagi.';
      }
    });
  }

  ngOnDestroy(): void {
    this.timers.forEach(timer => clearTimeout(timer));
    this.timers = [];
    this.resizeObserver?.disconnect();
    this.map?.remove();
  }
}