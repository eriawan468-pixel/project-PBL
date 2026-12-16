import { Routes } from '@angular/router';
import { HomeComponent } from './home/home.component';
import { ReportFormComponent } from './report-form/report-form.component';
import { DetailLaporanComponent } from './detail-laporan/detail-laporan.component';
import { LacakComponent } from './lacak/lacak.component';
import { AdminLoginComponent } from './admin-login/admin-login.component';
import { AdminComponent } from './admin/admin.component';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'lapor', component: ReportFormComponent },
  { path: 'detail/:ticket', component: DetailLaporanComponent },
  { path: 'lacak', component: LacakComponent },
  { path: 'admin-login', redirectTo: 'admin/login', pathMatch: 'full' },
  { path: 'admin/login', component: AdminLoginComponent },
  { path: 'admin', component: AdminComponent },
  { path: '**', redirectTo: '' }
];