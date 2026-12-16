import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { ReportItem, ReportService } from '../services/report.service';

export type WargaNavTab = 'beranda' | 'laporan-saya' | 'notifikasi' | 'profil';

export interface WargaProfileData {
  name: string;
  email: string;
  phone: string;
  role: string;
}

const WARGA_PROFILE_STORAGE_KEY = 'warga_profile';
const WARGA_LOGGED_IN_STORAGE_KEY = 'warga_logged_in';

const DEFAULT_WARGA_PROFILE: WargaProfileData = {
  name: 'Budi Warga',
  email: 'budi@mail.com',
  phone: '08123456789',
  role: 'Warga',
};

@Component({
  selector: 'app-warga-profil',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './warga-profil.component.html',
  styleUrl: './warga-profil.component.css',
})
export class WargaProfilComponent implements OnInit, OnChanges {
  @Input() activeTab: WargaNavTab = 'profil';
  @Input() syncFromReports = true;
  @Input() dikirimCount = 0;
  @Input() diprosesCount = 0;
  @Input() selesaiCount = 0;
  @Output() tabChange = new EventEmitter<WargaNavTab>();
  @Output() backClick = new EventEmitter<void>();
  @Output() logoutClick = new EventEmitter<void>();

  activeSummary: 'dikirim' | 'diproses' | 'selesai' = 'dikirim';

  profile: WargaProfileData = { ...DEFAULT_WARGA_PROFILE };

  formName = '';
  formEmail = '';
  formPhone = '';
  newPassword = '';

  statusMessage = '';
  errorMessage = '';
  isSaving = false;

  constructor(
    private router: Router,
    private reportService: ReportService
  ) {}

  ngOnInit(): void {
    this.loadStoredProfile();
    this.resetForm();
    if (this.syncFromReports) {
      this.loadReportStats();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (
      changes['dikirimCount'] ||
      changes['diprosesCount'] ||
      changes['selesaiCount']
    ) {
      this.dikirimCount = this.dikirimCount ?? 0;
      this.diprosesCount = this.diprosesCount ?? 0;
      this.selesaiCount = this.selesaiCount ?? 0;
    }

    if (changes['activeTab'] && this.activeTab === 'profil') {
      this.loadStoredProfile();
      this.resetForm();
      if (this.syncFromReports) {
        this.loadReportStats();
      }
    }
  }

  get initials(): string {
    const parts = (this.profile.name || 'BW').trim().split(/\s+/);
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
  }

  private loadStoredProfile(): void {
    try {
      const raw = localStorage.getItem(WARGA_PROFILE_STORAGE_KEY);
      if (!raw) {
        this.profile = { ...DEFAULT_WARGA_PROFILE };
        return;
      }
      const parsed = JSON.parse(raw) as Partial<WargaProfileData>;
      this.profile = {
        name: (parsed.name || DEFAULT_WARGA_PROFILE.name).trim(),
        email: (parsed.email || DEFAULT_WARGA_PROFILE.email).trim(),
        phone: (parsed.phone || DEFAULT_WARGA_PROFILE.phone).trim(),
        role: (parsed.role || DEFAULT_WARGA_PROFILE.role).trim(),
      };
    } catch {
      this.profile = { ...DEFAULT_WARGA_PROFILE };
    }
  }

  private saveStoredProfile(nextProfile: WargaProfileData): void {
    try {
      localStorage.setItem(WARGA_PROFILE_STORAGE_KEY, JSON.stringify(nextProfile));
      localStorage.setItem(WARGA_LOGGED_IN_STORAGE_KEY, 'true');
    } catch {
      // Abaikan jika gagal menulis ke localStorage
    }
  }

  private clearStoredSession(): void {
    try {
      localStorage.removeItem(WARGA_PROFILE_STORAGE_KEY);
      localStorage.removeItem(WARGA_LOGGED_IN_STORAGE_KEY);
    } catch {
      // Abaikan jika gagal menghapus dari localStorage
    }
  }

  private resetForm(): void {
    this.formName = this.profile.name;
    this.formEmail = this.profile.email;
    this.formPhone = this.profile.phone;
    this.newPassword = '';
  }

  private loadReportStats(): void {
    const activeEmail = (this.profile.email || '').trim().toLowerCase();
    if (!activeEmail) {
      this.dikirimCount = 0;
      this.diprosesCount = 0;
      this.selesaiCount = 0;
      return;
    }

    this.reportService.fetchReports().subscribe({
      next: (reports: ReportItem[]) => {
        if (!Array.isArray(reports) || reports.length === 0) {
          this.dikirimCount = 0;
          this.diprosesCount = 0;
          this.selesaiCount = 0;
          return;
        }

        const ownReports = reports.filter(r => {
          const repEmail = String((r as unknown as { reporterEmail?: string }).reporterEmail || '')
            .trim()
            .toLowerCase();
          return repEmail === activeEmail && r.status !== 'Ditolak';
        });

        this.dikirimCount = ownReports.length;
        this.diprosesCount = ownReports.filter(r => r.status === 'Diproses').length;
        this.selesaiCount = ownReports.filter(r => r.status === 'Selesai').length;
      },
      error: () => {
        this.dikirimCount = 0;
        this.diprosesCount = 0;
        this.selesaiCount = 0;
      },
    });
  }

  onBack(): void {
    this.errorMessage = '';
    this.statusMessage = '';
    if (this.backClick.observed) {
      this.backClick.emit();
    } else {
      this.activeTab = 'beranda';
      this.tabChange.emit('beranda');
      this.router.navigate(['/']);
    }
  }

  onSave(): void {
    this.errorMessage = '';
    this.statusMessage = '';

    const trimmedName = this.formName.trim();
    const trimmedEmail = this.formEmail.trim();
    const trimmedPhone = this.formPhone.trim();

    if (!trimmedName) {
      this.errorMessage = 'Nama lengkap wajib diisi.';
      return;
    }

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      this.errorMessage = 'Masukkan alamat email yang valid.';
      return;
    }

    if (!trimmedPhone) {
      this.errorMessage = 'Nomor HP wajib diisi.';
      return;
    }

    if (this.newPassword && this.newPassword.length < 6) {
      this.errorMessage = 'Kata sandi baru minimal 6 karakter.';
      return;
    }

    this.isSaving = true;

    setTimeout(() => {
      const updatedProfile: WargaProfileData = {
        ...this.profile,
        name: trimmedName,
        email: trimmedEmail,
        phone: trimmedPhone,
      };
      this.profile = updatedProfile;
      this.saveStoredProfile(updatedProfile);
      this.newPassword = '';
      this.isSaving = false;
      this.statusMessage = 'Perubahan profil berhasil disimpan dan akan dipakai saat mengirim laporan.';
    }, 200);
  }

  onLogout(): void {
    this.errorMessage = '';
    this.statusMessage = '';
    this.clearStoredSession();
    this.profile = { ...DEFAULT_WARGA_PROFILE };
    this.resetForm();

    if (this.logoutClick.observed) {
      this.logoutClick.emit();
    }

    this.activeTab = 'beranda';
    this.tabChange.emit('beranda');
    this.router.navigate(['/']);
  }

  selectTab(tab: WargaNavTab): void {
    this.activeTab = tab;
    this.tabChange.emit(tab);

    if (tab === 'beranda') {
      this.router.navigate(['/']);
    } else if (tab === 'laporan-saya') {
      this.router.navigate(['/lapor']);
    }
  }
}