import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';

interface AdminAccount {
  email: string;
  password: string;
}

@Component({
  selector: 'app-admin-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './admin-login.component.html',
  styleUrl: './admin-login.component.css'
})
export class AdminLoginComponent {
  email = 'admin@lumajang.go.id';
  password = 'admin123';
  errorMessage = '';
  isSubmitting = false;

  private readonly adminAccounts: AdminAccount[] = [
    {
      email: 'admin@lumajang.go.id',
      password: 'admin123'
    }
  ];

  constructor(private router: Router) {}

  private isCitizenEmail(email: string): boolean {
    try {
      const savedProfileRaw = localStorage.getItem('warga_profile');
      if (savedProfileRaw) {
        const parsed = JSON.parse(savedProfileRaw) as { email?: string };
        if (parsed?.email && parsed.email.trim().toLowerCase() === email.toLowerCase()) {
          return true;
        }
      }
    } catch {
      // Abaikan jika localStorage tidak tersedia atau gagal di-parse
    }

    const knownCitizenEmails = ['budi@mail.com', 'eriawan@mail.com'];
    return knownCitizenEmails.includes(email.toLowerCase());
  }

  onLogin(): void {
    if (this.isSubmitting) return;

    const cleanEmail = this.email.trim().toLowerCase();
    const cleanPassword = this.password.trim();

    if (!cleanEmail || !cleanPassword) {
      this.errorMessage = 'Email dan kata sandi wajib diisi.';
      return;
    }

    if (this.isCitizenEmail(cleanEmail)) {
      this.errorMessage = 'Akun warga tidak memiliki akses untuk masuk sebagai Admin.';
      return;
    }

    const matchedAdmin = this.adminAccounts.find(
      acc => acc.email.toLowerCase() === cleanEmail && acc.password === cleanPassword
    );

    if (!matchedAdmin) {
      this.errorMessage = 'Email atau kata sandi admin tidak valid.';
      return;
    }

    this.errorMessage = '';
    this.isSubmitting = true;

    try {
      localStorage.setItem('admin_logged_in', 'true');
      localStorage.setItem('admin_email', matchedAdmin.email);
    } catch {
      // Abaikan jika localStorage diblokir
    }

    this.router.navigate(['/admin']).finally(() => {
      this.isSubmitting = false;
    });
  }
}