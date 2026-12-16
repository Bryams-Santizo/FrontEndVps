import { Component, OnInit, signal, inject, ViewEncapsulation } from '@angular/core';
import { CommonModule, SlicePipe, DatePipe } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';

// Importaciones de Servicios y Modelos
import { EventoService, IEventoVisualizacion } from '../../services/eventos.service';
import { ProyectoService, ProyectoPublico } from '../../services/proyecto.service';
import { CapacitacionService, ICapacitacion } from '../../services/capacitacion.service';
import { ColaboracionService, IColaboracion } from '../../services/colaboracion.service';

export interface ISubtemaItem {
  nombre: string;
  descripcion: string;
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterLink, SlicePipe, DatePipe],
  templateUrl: './home.html',
  styleUrls: ['./home.css'],
  encapsulation: ViewEncapsulation.Emulated
})
export class Home implements OnInit {
  protected readonly title = signal('ADICAM');

  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);
  private readonly eventoService = inject(EventoService);
  private readonly proyectoService = inject(ProyectoService);
  private readonly capacitacionService = inject(CapacitacionService);
  private readonly colaboracionService = inject(ColaboracionService);

  // Estados de carga
  cargando = true;
  cargandoCapacitaciones = true;
  cargandoColaboraciones = true;
  mostrarTodoOrganizaciones = false;

  // Listados principales
  ultimosEventos: IEventoVisualizacion[] = [];
  proyectos: ProyectoPublico[] = [];
  capacitaciones: ICapacitacion[] = [];
  colaboraciones: IColaboracion[] = [];

  // Modal activo
  subtemaActual: ISubtemaItem | null = null;

  // Subtemas de Fase 1: Producción
  subtemas: ISubtemaItem[] = [];
  manejo_del_cultivo: ISubtemaItem[] = [];
  sanidad_vegetal: ISubtemaItem[] = [];
  tecnificacion_buenas_practicas: ISubtemaItem[] = [];
  organizacion_gestion: ISubtemaItem[] = [];
  sustentabilidad: ISubtemaItem[] = [];

  // Subtemas de Fase 2: Procesamiento
  beneficiado_humedo: ISubtemaItem[] = [];
  secado_almacenamiento: ISubtemaItem[] = [];
  procesos_diferenciados: ISubtemaItem[] = [];
  aseguramiento_calidad: ISubtemaItem[] = [];
  infraestructura: ISubtemaItem[] = [];
  gestion_ambiental: ISubtemaItem[] = [];

  // Subtemas de Fase 3: Comercialización
  tostado_molido: ISubtemaItem[] = [];
  desarrollo_producto: ISubtemaItem[] = [];
  desarrollo_marca: ISubtemaItem[] = [];
  mercados: ISubtemaItem[] = [];
  comercializacion: ISubtemaItem[] = [];
  certificaciones: ISubtemaItem[] = [];
  gestion_empresarial: ISubtemaItem[] = [];

  ngOnInit(): void {
    this.cargarUltimosEventos();
    this.cargarProyectos();
    this.cargarCapacitaciones();
    this.obtenercolaboraciones();
    this.cargarSubtemas();
  }

  // ==========================================
  // CARGA DE DATOS
  // ==========================================
  cargarSubtemas(): void {
    this.http.get<any>('assets/data/subtemas.json').subscribe({
      next: (data) => {
        if (!data) return;

        // Fase 1
        this.subtemas = data.subtemas || [];
        this.manejo_del_cultivo = data.manejo_del_cultivo || [];
        this.sanidad_vegetal = data.sanidad_vegetal || [];
        this.tecnificacion_buenas_practicas = data.tecnificacion_buenas_practicas || [];
        this.organizacion_gestion = data.organizacion_gestion || [];
        this.sustentabilidad = data.sustentabilidad || [];

        // Fase 2 (tolerante a espacios finales en las claves JSON)
        const pc = data.procesamiento_calidad || {};
        this.beneficiado_humedo = pc.beneficiado_humedo || [];
        this.secado_almacenamiento = pc.secado_almacenamiento || [];
        this.procesos_diferenciados = pc.procesos_diferenciados || [];
        this.aseguramiento_calidad = pc['Aseguramiento de la calidad '] || pc['Aseguramiento de la calidad'] || [];
        this.infraestructura = pc['Infraestructura y equipamiento '] || pc['Infraestructura y equipamiento'] || [];
        this.gestion_ambiental = pc['Gestión ambiental del beneficiado '] || pc['Gestión ambiental del beneficiado'] || [];

        // Fase 3
        const com = data.comercializacion || {};
        this.tostado_molido = com.tostado_molido || [];
        this.desarrollo_producto = com['Desarrollo de Producto'] || com['Desarrollo de producto'] || [];
        this.desarrollo_marca = com['Desarrollo de marca'] || [];
        this.mercados = com.mercados || [];
        this.comercializacion = com['Ventas y Comercialización'] || com['Comercialización'] || [];
        this.certificaciones = com.certificaciones || [];
        this.gestion_empresarial = com['Gestión Empresarial '] || com['Gestión Empresarial'] || [];
      },
      error: (err) => console.error('Error cargando subtemas:', err)
    });
  }

  cargarUltimosEventos(): void {
    this.cargando = true;
    this.eventoService.listarUltimosTres().subscribe({
      next: (eventos) => {
        this.ultimosEventos = eventos.slice(0, 3);
        this.cargando = false;
      },
      error: (err) => {
        console.error('Error cargando últimos eventos:', err);
        this.cargando = false;
      }
    });
  }

  cargarProyectos(): void {
    this.proyectoService.listarProyectosPublicos().subscribe({
      next: (lista) => (this.proyectos = lista || []),
      error: (err) => console.error('Error listando proyectos públicos:', err)
    });
  }

  cargarCapacitaciones(): void {
    this.cargandoCapacitaciones = true;
    this.capacitacionService.getCapacitaciones().subscribe({
      next: (data) => {
        this.capacitaciones = (data || []).filter((c) => c.activo).slice(0, 3);
        this.cargandoCapacitaciones = false;
      },
      error: (err) => {
        console.error('Error cargando capacitaciones:', err);
        this.cargandoCapacitaciones = false;
      }
    });
  }

  obtenercolaboraciones(): void {
    this.cargandoColaboraciones = true;
    this.colaboracionService.getColaboraciones().subscribe({
      next: (lista) => {
        this.colaboraciones = (lista || []).slice(0, 3);
        this.cargandoColaboraciones = false;
      },
      error: (err) => {
        console.error('Error listando colaboraciones:', err);
        this.cargandoColaboraciones = false;
      }
    });
  }

  // ==========================================
  // NAVEGACIÓN Y MODALES
  // ==========================================
  abrirModal(subtema: ISubtemaItem): void {
    this.subtemaActual = subtema;
  }

  navegarAFiltro(subtema: string): void {
    this.router.navigate(['/verproyectos'], {
      queryParams: { filtro: subtema }
    });
  }

  verProyecto(p: ProyectoPublico): void {
    if (p?.id) {
      this.router.navigate(['/verproyectos'], { queryParams: { id: p.id } });
    }
  }

  verColaboracion(): void {
    this.router.navigate(['/redes']);
  }

  toggleOrganizaciones(): void {
    this.mostrarTodoOrganizaciones = !this.mostrarTodoOrganizaciones;
  }

  downloadFile(project: ProyectoPublico): void {
    if (!project.documentoUrl) return;
    const host = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
    const protocol = typeof window !== 'undefined' ? window.location.protocol : 'http:';
    const url = `${protocol}//${host}:8080${project.documentoUrl}`;

    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.click();
  }

  previewFile(project: ProyectoPublico): void {
    if (!project.documentoUrl) return;
    const match = project.documentoUrl.match(/\/download\/(\d+)/);
    if (!match) return;

    const mediaId = match[1];
    const host = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
    const protocol = typeof window !== 'undefined' ? window.location.protocol : 'http:';
    const url = `${protocol}//${host}:8080/api/media/view/${mediaId}`;

    window.open(url, '_blank');
  }

  // ==========================================
  // MÉTODOS AUXILIARES VISUALES
  // ==========================================
  obtenerUrlEvidencia(nombreArchivo: string): string {
    return `/uploads/${nombreArchivo}`;
  }

  obtenerUrlImagen(url: string | null): string {
    return url || '/Imegenes/default_project.png';
  }

  formatearDia(fechaStr: string): string {
    if (!fechaStr) return 'XX';
    const date = new Date(fechaStr);
    return isNaN(date.getTime()) ? 'XX' : date.getUTCDate().toString().padStart(2, '0');
  }

  formatearMes(fechaStr: string): string {
    if (!fechaStr) return 'Mes';
    const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const date = new Date(fechaStr);
    return isNaN(date.getTime()) ? 'Mes' : meses[date.getUTCMonth()];
  }

  obtenerClaseEstatus(estado: string | null | undefined): string {
    const valor = (estado || '').toLowerCase();
    if (valor.includes('curso')) return 'badge badge-encurso';
    if (valor.includes('final')) return 'badge badge-finalizado';
    if (valor.includes('cancel')) return 'badge badge-cancelado';
    return 'badge badge-default';
  }

  obtenerFondoDinamico(index: number): string {
    switch (index % 3) {
      case 0: return 'bg-primary-custom';
      case 1: return 'bg-dark';
      case 2: return 'bg-success-custom';
      default: return 'bg-secondary';
    }
  }

  obtenerFechaCurso(id: number | undefined): Date {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() + ((id || 1) * 7));
    return fecha;
  }
}
