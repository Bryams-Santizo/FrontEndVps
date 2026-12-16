import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';

import { Home } from './home';
import { EventoService } from '../../services/eventos.service';
import { ProyectoService } from '../../services/proyecto.service';
import { CapacitacionService } from '../../services/capacitacion.service';
import { ColaboracionService } from '../../services/colaboracion.service';

describe('Home', () => {
  let component: Home;
  let fixture: ComponentFixture<Home>;
  let httpTestingController: HttpTestingController;
  let router: Router;

  // Servicios simulados (Mocks)
  const mockEventoService = {
    listarUltimosTres: jasmine.createSpy('listarUltimosTres').and.returnValue(of([
      { id: 1, nombre: 'Foro Cafetalero 2026', fechaInicio: '2026-10-15', tipo: 'Foro', lugar: 'Tapachula' }
    ]))
  };

  const mockProyectoService = {
    listarProyectosPublicos: jasmine.createSpy('listarProyectosPublicos').and.returnValue(of([
      { id: 101, nombre: 'Sensor de Humedad en Cafetal', estado: 'En Curso', descripcion: 'Proyecto IoT' }
    ]))
  };

  const mockCapacitacionService = {
    getCapacitaciones: jasmine.createSpy('getCapacitaciones').and.returnValue(of([
      { id: 1, nombre: 'Taller de Catación SCA', activo: true, duracion: '20 hrs', costo: 'Gratuito' }
    ]))
  };

  const mockColaboracionService = {
    getColaboraciones: jasmine.createSpy('getColaboraciones').and.returnValue(of([
      { id: 1, nombre: 'AMECAFE' }
    ]))
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: EventoService, useValue: mockEventoService },
        { provide: ProyectoService, useValue: mockProyectoService },
        { provide: CapacitacionService, useValue: mockCapacitacionService },
        { provide: ColaboracionService, useValue: mockColaboracionService }
      ]
    }).compileComponents();

    httpTestingController = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(Home);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  it('debe crearse correctamente el componente', () => {
    fixture.detectChanges();

    // Responder la petición de subtemas.json
    const req = httpTestingController.expectOne('assets/data/subtemas.json');
    req.flush({ subtemas: [{ nombre: 'Variedades', descripcion: 'Descripción' }] });

    expect(component).toBeTruthy();
  });

  it('debe formatear el día y el mes correctamente', () => {
    expect(component.formatearDia('2026-10-24T12:00:00Z')).toBe('24');
    expect(component.formatearMes('2026-10-24T12:00:00Z')).toBe('Oct');
    expect(component.formatearDia('')).toBe('XX');
  });

  it('debe navegar hacia /verproyectos con el filtro seleccionado', () => {
    const navigateSpy = spyOn(router, 'navigate');
    component.navegarAFiltro('Sanidad');

    expect(navigateSpy).toHaveBeenCalledWith(['/verproyectos'], {
      queryParams: { filtro: 'Sanidad' }
    });
  });

  it('debe asignar el subtema actual al abrir el modal', () => {
    const sub = { nombre: 'Poda', descripcion: 'Manejo de tejido' };
    component.abrirModal(sub);

    expect(component.subtemaActual).toEqual(sub);
  });

  it('debe manejar errores en la carga de eventos sin romper la aplicación', () => {
    mockEventoService.listarUltimosTres.and.returnValue(throwError(() => new Error('Error de red')));
    component.cargarUltimosEventos();

    expect(component.cargando).toBeFalse();
    expect(component.ultimosEventos.length).toBe(0);
  });
});
