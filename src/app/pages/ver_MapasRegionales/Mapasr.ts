import { Component, OnInit, AfterViewInit, Inject, PLATFORM_ID, ChangeDetectorRef, NgZone } from '@angular/core';
import { isPlatformBrowser, CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Router } from '@angular/router';

import actoresJson from '../../../assets/data/actores.json';
import datosCafeDeJson from '../../../assets/data/regiones-cafe.json';
import coordsMunicipiosJson from '../../../assets/data/coords.json';
import iconMapJson from '../../../assets/data/iconMap.json';

const iconMap = iconMapJson as Record<string, string>;
const coordsMunicipios = coordsMunicipiosJson as unknown as Record<string, [number, number]>;

function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

interface IRegionalData {
  nombreRegion: string;
  municipios: string[];
  actoresDetalle: { 
    productores: number; cooperativas: number; acopiadores: number; 
    exportadores: number; tostadores: number; proveedores: number; ayuntamientos: number, empresas: number; 
  };
  productoresPorTamano: { small: number; medium: number; large: number; promedioSuperficie: string };
  rangoAltitudinal: string;
  altitudPromedio: number;
  variedadesPredominantes: string[];
  produccionEstimada: string;
  totalProduccion: string;
}

interface IMunicipioData {
  nombre: string;
  zona: string;
  actores: {
    productores: string;
    cooperativas: string;
    exportacion: string;
    ayuntamiento: string;
    empresas: string
  };
  infoProductores: {
    perfil: string;
    promedioFinca: string;
  };
  altura: string;
  variedades: string[];
  produccionHa: string;
  clima: string;
}

let L: any = null;

@Component({
  selector: 'app-mapas-regionales',
  standalone: true,
  imports: [FormsModule, CommonModule],
  templateUrl: './MapasR.html',
  styleUrls: ['./MapasR.css']
})
export class MapaR implements OnInit, AfterViewInit {

  public vistaActual: 'productores' | 'empresas' | 'institutos' = 'productores';
  
  // Arreglos de datos fuentes originales (sin filtrar) para el municipio seleccionado
  private fuentesProductores: any[] = [];
  private fuentesEmpresas: any[] = [];
  private fuentesInstitutos: any[] = [];

  // Arreglos que están bindeados a las tablas del HTML (estos sí mutan con el filtro)
  public productoresMunicipio: any[] = [];
  public empresasMunicipio: any[] = [];
  public institutosMunicipio: any[] = [];
  
  public modoTabla: boolean = true;
  municipios: any[] = [];

  public filtroEslabon: string = '';
  public filtroCertificacion: string = '';
  public actoresData: any = actoresJson;
  private map: any;
  private markersGroup: any = null;
  private capaEstadoActual: any = null;
  private mexicoFeatures: any[] = [];

  public isLoading = true;
  public selectedRegionData: IRegionalData | null = null;
  public esChiapasVisible = false;
  public selectedMunicipio: IMunicipioData | null = null;
  public pSeleccionado: any = null;
  public verListado: boolean = false;
  public nombreEstadoSeleccionado: string = 'México';

  // Se agregaron 'empresas' e 'institutos' para que coincidan con la propiedad 'tipo' de tus JSONs
  public eslabones: string[] = ['productores', 'cooperativas', 'exportacion', 'ayuntamiento', 'empresas', 'institutos'];
  public certificaciones: string[] = ['Orgánico', 'Fair Trade', 'Rainforest'];

  // Zonas duras de Chiapas para control de renderizado de mapas
  private listaZonas = [
    { name: "Soconusco", color: "#4b2e2b", mun: ["Tapachula","Cacahoatán","Unión Juárez","Tuxtla Chico","Huixtla","Huehuetán","Tuzantán"] },
    { name: "Sierra Madre", color: "#6F4E37", mun: ["Siltepec","Motozintla","El Porvenir","Mazapa de Madero","La Grandeza","Frontera Comalapa","Amatenango de la Frontera","Chicomuselo","Bella Vista","Bejucal de Ocampo","Honduras de la Sierra","Capitán Luis Ángel Vidal"] },
    { name: "Frailesca", color: "#8b5a2b", mun: ["Ángel Albino Corzo","La Concordia","Villa Corzo","Montecristo de Guerrero"] },
    { name: "Los Altos", color: "#a67c52", mun: ["Chenalhó","Tenejapa","Oxchuc","San Cristóbal de las Casas","Huixtán","Pantelhó","Altamirano"] },
    { name: "Selva", color: "#cd853f", mun: ["Ocosingo","Yajalón","Chilón","Palenque","Salto de Agua","Maravilla Tenejapa"] },
    { name: "Norte", color: "#d2691e", mun: ["Pichucalco","Amatán","Ixtacomitán","Solosuchiapa","Cintalapa"] },
    { name: "Meseta Comiteca", color: "#f4a460", mun: ["Las Margaritas","La Trinitaria","Independencia","Comitán de Domínguez","Las Rosas","Maravilla Tenejapa","Tzimol"] }
  ];

  constructor(
     private router: Router,
    @Inject(PLATFORM_ID) private platformId: Object, 
    private ngZone: NgZone, 
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this.municipios = Object.entries(datosCafeDeJson).map(([nombre, info]: any) => ({
      nombre,
      ...info
    }));
  }

  async ngAfterViewInit() {
    if (isPlatformBrowser(this.platformId)) {
        document.addEventListener('abrirListado', () => {
            this.ngZone.run(() => {
                this.activarListado();
            });
        });

        const leafletModule = await import('leaflet');
        L = leafletModule.default || leafletModule;
        this.initMap();
    }
  }

  private initMap() {
    if (!L) return;
    this.map = L.map('map-container').setView([23.6, -102.5], 5);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(this.map);
    this.markersGroup = L.layerGroup().addTo(this.map);

    this.cargarMapaCompleto();
    this.isLoading = false;
    this.cdr.detectChanges();
  }

  getColorEstado(nombre: string): string {
    if (!nombre) return '#ccc';
    const productoresPrincipales = ['Chiapas', 'Veracruz de Ignacio de la Llave', 'Veracruz', 'Oaxaca', 'Puebla', 'Guerrero'];
    const productoresSecundarios = ['Hidalgo', 'Nayarit', 'San Luis Potosí', 'Jalisco', 'Colima'];
    
    if (productoresPrincipales.includes(nombre)) return '#4b2e2b';
    if (productoresSecundarios.includes(nombre)) return '#a67c52';
    return '#d2b48c';
  }

  async cargarMapaCompleto() {
    this.markersGroup.clearLayers();
    if (this.capaEstadoActual) this.map.removeLayer(this.capaEstadoActual);

    try {
      const resMexico = await fetch('https://raw.githubusercontent.com/angelnmara/geojson/master/mexicoHigh.json');
      const mexicoRaw = await resMexico.json();
      this.mexicoFeatures = mexicoRaw.features;

      this.capaEstadoActual = L.geoJSON(this.mexicoFeatures, {
        style: (feature: any) => ({
          color: '#ffffff', 
          weight: 1,
          fillOpacity: 0.8,
          fillColor: this.getColorEstado(feature?.properties.name) 
        }),
        onEachFeature: (feature: any, layer: any) => {
          layer.bindTooltip(feature.properties.name);
          layer.on({
            mouseover: (e: any) => e.target.setStyle({ fillOpacity: 1, weight: 2 }),
            mouseout: (e: any) => e.target.setStyle({ fillOpacity: 0.8, weight: 1 }),
            click: () => this.ngZone.run(() => this.seleccionarEstado(feature))
          });
        }
      }).addTo(this.map);

      this.map.fitBounds(this.capaEstadoActual.getBounds());
    } catch (error) {
      console.error("Error cargando el mapa:", error);
    }
  }

  crearIconoHTML(tipo: string) {
    const icono = this.obtenerIcono(tipo);
    return L.divIcon({
      className: '',
      html: `
        <div style="
          width:32px;
          height:32px;
          border-radius:50%;
          display:flex;
          align-items:center;
          justify-content:center;
          color:white;
          font-size:16px;
          background:${this.getColor(tipo)};
          box-shadow:0 2px 6px rgba(0,0,0,0.4);
        ">
          <i class="bi ${icono}"></i>
        </div>
      `,
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    });
  }

  getColor(tipo: string): string {
    switch (tipo) {
      case 'productores': return '#28a745';
      case 'empresas': return '#0d6efd';
      case 'cooperativas': return '#ffc107';
      case 'institutos': return '#6f42c1';
      default: return '#6c757d';
    }
  }

  obtenerIcono(tipo: string): string {
    return iconMap[tipo] || 'bi-circle';
  }

  private seleccionarEstado(feature: any) {
    const nombre = feature.properties.name;
    this.nombreEstadoSeleccionado = nombre;

    const bounds = L.geoJSON(feature).getBounds();
    this.map.flyToBounds(bounds, { padding: [20, 20], duration: 1.2 });

    if (this.markersGroup) {
      this.markersGroup.clearLayers();
    }

    L.geoJSON(feature, {
      style: { color: '#ffffff', weight: 3, fillOpacity: 0.1 }
    }).addTo(this.markersGroup);

    if (nombre === 'Chiapas') {
      this.esChiapasVisible = true;
      this.cargarZonasIndividuales();
    } else {
      this.esChiapasVisible = false;
      this.selectedRegionData = null;
    }
    this.cdr.detectChanges();
  }

  private cargarZonasIndividuales() {
    this.markersGroup.clearLayers();

    this.listaZonas.forEach(z => {
      const rData = this.generarDatosReales(z.name, z.mun);

      z.mun.forEach(nombre => {
        const key = Object.keys(coordsMunicipios).find(k => normalizar(k) === normalizar(nombre));
        const coord = key ? coordsMunicipios[key] : null;

        if (!coord) return;
        
        const marker = L.circleMarker(coord, {
          radius: 8,
          color: '#fff',
          weight: 2,
          fillColor: z.color, 
          fillOpacity: 1
        }).addTo(this.markersGroup);

        marker.bindTooltip(nombre);
        marker.on('click', () => this.ngZone.run(() => {
          this.selectedRegionData = rData;
          this.seleccionarMunicipio(nombre, z.name);
        }));
      });
    });
  }

  private generarDatosReales(nombre: string, municipios: string[]): IRegionalData {
    const stats: any = (datosCafeDeJson as any).regiones || {};
    const s = stats[nombre] || { alt: "0", prom: 0, prod: "0", var: [], p: 0 };

    return {
      nombreRegion: nombre,
      municipios,
      actoresDetalle: { 
        productores: s.p, cooperativas: 35, acopiadores: 15,
        exportadores: 10, tostadores: 12, empresas: 13, proveedores: 20, ayuntamientos: municipios.length
      },
      productoresPorTamano: { 
        small: Math.floor(s.p * 0.9),
        medium: Math.floor(s.p * 0.08),
        large: Math.floor(s.p * 0.02),
        promedioSuperficie: "3.5 ha"
      },
      rangoAltitudinal: s.alt + " msnm",
      altitudPromedio: s.prom,
      variedadesPredominantes: s.var,
      produccionEstimada: 'Alta',
      totalProduccion: s.prod + ' Quintales oro/año'
    };
  }

  public seleccionarMunicipio(nombreMun: string, zona: string) {
    // Al seleccionar un nuevo municipio, limpiamos filtros previos para ver todo al inicio
    this.filtroEslabon = '';
    this.filtroCertificacion = '';

    const todosRegiones = datosCafeDeJson as Record<string, any>;
    const keyRegion = Object.keys(todosRegiones).find(k => k.toLowerCase() === nombreMun.toLowerCase());
    const datosRegionales = keyRegion ? todosRegiones[keyRegion] : null;

    const nombreParaActores = nombreMun === 'Frontera Comalapa' ? 'F. Comalapa' : nombreMun;
    const datosActores = this.actoresData[nombreParaActores] || this.actoresData[nombreMun];

    if (datosRegionales || datosActores) {
      this.selectedMunicipio = { 
        nombre: nombreMun, 
        zona: zona, 
        ...datosRegionales, 
        actores: datosRegionales?.actores || datosActores?.resumenActores 
      };

      // Guardamos la fuente intacta para poder filtrar de forma local repetidas veces
      this.fuentesProductores = datosActores?.productores || datosRegionales?.productores || [];
      this.fuentesEmpresas = datosActores?.empresas || datosRegionales?.empresas || [];
      this.fuentesInstitutos = datosActores?.institutos || datosRegionales?.institutos || [];
    } else {
      this.selectedMunicipio = null;
      this.fuentesProductores = [];
      this.fuentesEmpresas = [];
      this.fuentesInstitutos = [];
    }

    // Ejecutamos el dibujado inicial sin filtros
    this.renderizarPuntosYListas();
    
    const coord = coordsMunicipios[nombreMun];
    if (coord && this.map) {
      this.map.flyTo(coord, 11, { animate: true, duration: 1.5 });
    }

    this.verListado = true;
    this.cdr.detectChanges();
  }

  /**
   * NUEVO MÉTODO CENTRALIZADO: 
   * Filtra las colecciones en memoria y dibuja en el mapa únicamente lo que cumple las condiciones.
   */
  public applyFilters() {
    this.renderizarPuntosYListas();
  }

  private renderizarPuntosYListas() {
    if (!this.map || !this.markersGroup) return;
    
    // 1. Limpiamos marcadores previos del mapa
    this.markersGroup.clearLayers();

    // Función de filtrado genérica para los items
    const cumpleFiltros = (item: any, tipoPorDefecto: string) => {
      const tipoItem = item.tipo || tipoPorDefecto;
      const cumpleEslabon = this.filtroEslabon ? tipoItem === this.filtroEslabon : true;
      const cumpleCert = this.filtroCertificacion ? (item.certificaciones || []).includes(this.filtroCertificacion) : true;
      return cumpleEslabon && cumpleCert;
    };

    // 2. Filtrar listas en base a lo que el usuario seleccionó en el Sidebar
    this.productoresMunicipio = this.fuentesProductores.filter(p => cumpleFiltros(p, 'productores'));
    this.empresasMunicipio = this.fuentesEmpresas.filter(e => cumpleFiltros(e, 'empresas'));
    this.institutosMunicipio = this.fuentesInstitutos.filter(i => cumpleFiltros(i, 'institutos'));

    // 3. Unificar todo lo filtrado para mandarlo directamente como marcadores individuales al mapa
    const totalItemsAMapear = [
      ...this.productoresMunicipio.map(p => ({ ...p, tipoDeducido: 'productores' })),
      ...this.empresasMunicipio.map(e => ({ ...e, tipoDeducido: 'empresas' })),
      ...this.institutosMunicipio.map(i => ({ ...i, tipoDeducido: 'institutos' }))
    ];

    // 4. Dibujar marcadores validados
    totalItemsAMapear.forEach((item: any) => {
      // Intentar obtener coordenadas propias del item, sino usar la del municipio seleccionado
      let latlng: [number, number] | null = item.coords || null;
      if (!latlng && this.selectedMunicipio) {
        latlng = coordsMunicipios[this.selectedMunicipio.nombre] || null;
      }

      if (!latlng) return;

      const marker = L.marker(latlng, {
        icon: this.crearIconoHTML(item.tipo || item.tipoDeducido)
      }).addTo(this.markersGroup);

      marker.bindPopup(`
        <div style="text-align:center; font-family: sans-serif;">
          <strong style="color: #4b2e2b;">${item.nombre}</strong><br>
          <span class="badge bg-dark text-white mt-1" style="font-size:10px;">${item.tipo || item.tipoDeducido}</span>
        </div>
      `);
    });

    this.cdr.detectChanges();
  }

  public generateReport() {
    if (!this.selectedRegionData) return;

    const d = this.selectedRegionData;
    const doc = new jsPDF();

    doc.setFillColor(0, 59, 111);
    doc.rect(0, 0, 210, 40, 'F');
    doc.setTextColor(255, 255, 255);
    doc.text(`REPORTE REGIONAL: ${d.nombreRegion}`, 15, 25);

    autoTable(doc, {
      startY: 50,
      head: [['Concepto', 'Información']],
      body: [
        ['Municipios', d.municipios.join(', ')],
        ['Producción', d.totalProduccion],
        ['Variedades', d.variedadesPredominantes.join(', ')],
        ['Altura Media', d.altitudPromedio + ' msnm']
      ],
      headStyles: { fillColor: [0, 59, 111] }
    });

    doc.save(`Reporte_Cafe_${d.nombreRegion}.pdf`);
  }

  public activarListado() {
    this.verListado = true;
    setTimeout(() => {
      document.getElementById('seccion-listado')?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  }

  abrirDetalle(productor: any) {
    this.pSeleccionado = productor;
  }

  cambiarVista(vista: 'productores' | 'empresas' | 'institutos') {
    this.vistaActual = vista;
  }

  public contactarTecnologico(municipio: string) {
    const urlsTec: Record<string, string> = {
      'Frontera Comalapa': 'http://www.fcomalapa.tecnm.mx/',
      'Comitán de Domínguez': 'https://comitan.tecnm.mx/',
      'Ocosingo': 'https://ocosingo.tecnm.mx/',
      'Tapachula': 'https://tapachula.tecnm.mx/'
    };
    const urlDestino = urlsTec[municipio] || 'https://www.tecnm.mx/'; 
    window.open(urlDestino, '_blank');
  }

  regresarMapa() {
    this.verListado = false;
    this.selectedMunicipio = null;
    this.selectedRegionData = null;
    this.filtroEslabon = '';
    this.filtroCertificacion = '';
    this.cargarMapaCompleto();
  }

  public regresarMenu() {
    this.router.navigate(['/home']);
  }
}
