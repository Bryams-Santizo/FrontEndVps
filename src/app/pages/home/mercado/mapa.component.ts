import { AfterViewInit, Component, Inject, OnDestroy, OnInit, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { Router, RouterModule } from '@angular/router';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

@Component({
  selector: 'app-globo-cafetalero',
  standalone: true,
  imports: [CommonModule, FormsModule, HttpClientModule, RouterModule],
  templateUrl: './mapa.component.html',
  styleUrls: ['./mapa.component.css']
})
export class mundo implements AfterViewInit, OnDestroy, OnInit {
  // --- 1. ESTADOS DE CONTROL DE INTERFAZ ---
  selectedMarket: string = 'internacional';
  selectedSegment: any = null;
  selectedNiche: any = null;
  selectedLocation: string | null = null;
  activeDetail: any = null;
  locationData: any = {};
  currentDestinosList: string[] = [];

  // --- 2. ALMACENAMIENTO DE DATOS (PROVENIENTES DE JSON) ---
  segmentsData: any[] = [];
  technicalData: any[] = [];
  locationsData: any = {};

  // --- 3. REFERENCIAS GLOBALES (GLOBOS Y GRÁFICAS) ---
  private globe: any;
  private chart: any;
  private worldFeatures: any[] = [];
  private mexicoFeatures: any[] = [];

  constructor(
    private router: Router,
    private http: HttpClient,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {}

  // --- 4. CICLO DE VIDA: INICIALIZACIÓN ---
  ngOnInit(): void {
    this.loadJSONs();
  }

  /**
   * Carga los datos maestros desde los archivos JSON en assets.
   * Mantiene la estructura técnica y de mercado.
   */
  loadJSONs() {
    this.http.get('assets/data/segments.json').subscribe((data: any) => {
      this.segmentsData = data.segments || data;
    });
    this.http.get('assets/data/technical-structure.json').subscribe((data: any) => {
      this.technicalData = data;
    });
    this.http.get('assets/data/locations.json').subscribe((data: any) => {
      this.locationsData = data;
    });
  }

  // --- 5. LÓGICA DE FILTRADO Y SELECCIÓN ---

  /**
   * Cambia el ámbito entre Nacional (México) e Internacional.
   * Reinicia la cámara del globo y limpia selecciones previas.
   */
  setMarket(type: string) {
    this.selectedMarket = type;
    this.selectedSegment = null;
    this.selectedNiche = null;
    this.activeDetail = null;
    this.selectedLocation = null;
    this.currentDestinosList = [];
    this.destroyChart();

    if (!this.globe) return;

    if (type === 'nacional') {
      this.globe.polygonsData(this.mexicoFeatures);
      // Foco en México (Vista previa nacional)
      this.globe.pointOfView({ lat: 23.5, lng: -102, altitude: 2.2 }, 1200);
    } else {
      this.globe.polygonsData(this.worldFeatures);
      // Foco en el Océano Atlántico (Vista previa global)
      this.globe.pointOfView({ lat: 15, lng: -40, altitude: 2.5 }, 1200);
    }
    this.resetGlobeStyles();
  }

  /**
   * Selecciona un segmento técnico (Especialidad, Premium, etc.)
   * Actualiza la lista de destinos derecha y resalta el mapa.
   */
  selectSegment(segment: any) {
    this.selectedSegment = segment;
    this.selectedNiche = null;
    this.activeDetail = null;
    this.selectedLocation = null;
    this.destroyChart();
    
    // Filtra la lista de países o estados según el segmento seleccionado
    this.currentDestinosList = (this.selectedMarket === 'nacional') ? segment.estados : segment.paises;
    
    this.applyHighlight(segment);
    this.focusOnGeography();
  }

  /**
   * Obtiene los bloques de información técnica para el acordeón izquierdo.
   */
  getTechDetails(segmentId: string) {
    return this.technicalData.find(t => t.id === segmentId)?.bloques || [];
  }

  /**
   * Filtra los nichos de alto valor asociados al segmento activo.
   */
  getNichesForSegment(segmentId: string) {
    // Si technical-structure tiene una propiedad segmentoRef, lo filtramos.
    // De lo contrario, devuelve los bloques del segmento.
    return this.technicalData.filter(n => n.segmentoRef === segmentId);
  }

  selectNiche(niche: any) {
    this.selectedNiche = niche;
    this.applyHighlight(niche);
  }

  // --- 6. DETALLE ANALÍTICO Y GRÁFICAS ---

  /**
   * Procesa y muestra toda la información del destino seleccionado.
   * Maneja el directorio, la tabla de mercado y dispara la gráfica.
   */
  mostrarDetalle(nombre: string) {
    const data = this.locationsData[this.selectedMarket]?.[nombre];
    
    // Si no existen datos en el JSON para ese país/estado, creamos un objeto vacío para evitar errores
    if (!data) {
      console.warn(`Sin datos en JSON para: ${nombre}`);
      this.locationData = { demanda: 0, precioNivel: 0, acceso: 0, competenciaNivel: 0, actores: "No registrados" };
    } else {
      this.locationData = data;
    }

    this.selectedLocation = nombre;

    // Lógica para transformar el string de Actores en objetos con Enlaces (Extracción de URLs)
    const actoresRaw = data?.actores || "";
    const directorioProcesado = actoresRaw.split(',').map((actorStr: string) => {
      const match = actorStr.match(/\((.*?)\)/); // Busca lo que esté entre paréntesis (URL)
      return match 
        ? { isLink: true, url: match[1], text: actorStr.replace(/\(.*\)/, '').trim() }
        : { isLink: false, url: '', text: actorStr.trim() };
    });

    // Mapeo unificado para el HTML (independiente de si es nacional o internacional)
    this.activeDetail = {
      nombre: nombre,
      perfil: data?.perfil || "Información en proceso de carga.",
      canal: data?.canal || data?.requisitos || "Consultar canal de venta.",
      logistica: data?.logistica || data?.ventana || "Sujeto a temporada.",
      precios: data?.precios || data?.competencia || "Variable según mercado.",
      directorioProcesado: directorioProcesado
    };

    // Renderizado de gráfica y scroll suave al panel inferior
    setTimeout(() => {
      this.createChart();
      const panel = document.getElementById('analisis-mercado-inferior');
      if (panel) panel.scrollIntoView({ behavior: 'smooth' });
    }, 150);
  }

  /**
   * Lógica de Chart.js para el panel inferior.
   */
  createChart() {
    if (!isPlatformBrowser(this.platformId)) return;
    const canvas: any = document.getElementById('marketChart');
    if (!canvas) return;

    this.destroyChart(); // Evita superposición de gráficas

    // Datos extraídos del JSON locations.json
    const metrics = [
      this.locationData.demanda || 0,
      this.locationData.precioNivel || 0,
      this.locationData.acceso || 0,
      this.locationData.competenciaNivel || 0
    ];

    this.chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: ['Demanda', 'Nivel Precio', 'Acceso', 'Competencia'],
        datasets: [{
          label: 'Análisis de Viabilidad (%)',
          data: metrics,
          backgroundColor: ['#ffd700', '#1a3c6d', '#ffd700', '#1a3c6d'],
          borderColor: '#ffffff',
          borderWidth: 1,
          borderRadius: 5
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: '#ffffff', font: { family: 'Helvetica' } } } },
        scales: {
          y: { beginAtZero: true, max: 100, ticks: { color: '#ffffff' }, grid: { color: 'rgba(255,255,255,0.1)' } },
          x: { ticks: { color: '#ffffff' }, grid: { display: false } }
        }
      }
    });
  }

  destroyChart() {
    if (this.chart) {
      this.chart.destroy();
      this.chart = null;
    }
  }

  // --- 7. LÓGICA DEL GLOBO 3D (GLOBE.GL) ---

  async ngAfterViewInit() {
    if (!isPlatformBrowser(this.platformId)) return;

    const GlobeModule = await import('globe.gl');
    const Globe = GlobeModule.default;
    const container = document.getElementById('coffee-globe');
    if (!container) return;

    this.globe = new Globe(container)
      .backgroundColor('rgba(0,0,0,0)')
      .showAtmosphere(true)
      .atmosphereColor('#1a3c6d')
      .globeImageUrl('//unpkg.com/three-globe/example/img/earth-blue-marble.jpg')
      .polygonStrokeColor(() => '#ffd700')
      .polygonCapColor(() => 'rgba(255, 255, 255, 0.15)')
      .polygonSideColor(() => 'rgba(26, 60, 109, 0.5)')
      .onPolygonClick((obj: any) => {
        const name = obj.properties.name || obj.properties.ADMIN;
        this.mostrarDetalle(name);
      })
      .polygonLabel((f: any) => `
        <div style="background: #1a3c6d; color: white; padding: 8px; border: 1px solid #ffd700; border-radius: 4px;">
          <b>${f.properties.name || f.properties.ADMIN}</b>
        </div>
      `);

    // Inyectar el foco de cámara para centrar el mundo
    const controls = this.globe.controls();
    if (controls) {
      controls.enableDamping = true;
      controls.dampingFactor = 0.05;
    }

    // Carga de geometrías (GeoJSON)
    try {
      const [resW, resM] = await Promise.all([
        fetch('https://unpkg.com/world-atlas@2/countries-110m.json'),
        fetch('https://raw.githubusercontent.com/angelnmara/geojson/master/mexicoHigh.json')
      ]);

      const wRaw = await resW.json();
      const topojson = await import('topojson-client');
      this.worldFeatures = (topojson.feature(wRaw, wRaw.objects.countries) as any).features;
      
      const mexicoRaw = await resM.json();
      this.mexicoFeatures = mexicoRaw.features;

      this.setMarket('internacional'); // Inicia en vista global

    } catch (err) {
      console.error("Error cargando mapas:", err);
    }
  }

  /**
   * Resalta visualmente los países o estados que pertenecen al segmento seleccionado.
   */
  private applyHighlight(data: any) {
    if (!this.globe || !data) return;
    const targets = (this.selectedMarket === 'nacional' ? data.estados : data.paises) || [];
    const lower = targets.map((t: string) => t.toLowerCase().trim());

    this.globe.polygonCapColor((f: any) => {
      const geoName = (f.properties.name || f.properties.ADMIN || '').toLowerCase().trim();
      return lower.includes(geoName) ? 'rgba(255, 215, 0, 0.8)' : 'rgba(255, 255, 255, 0.15)';
    });
  }

  /**
   * Ajusta la posición de la cámara del globo según el mercado seleccionado.
   */
  private focusOnGeography() {
    if (!this.globe) return;
    if (this.selectedMarket === 'nacional') {
      this.globe.pointOfView({ lat: 23.5, lng: -102, altitude: 2.0 }, 1000);
    } else {
      this.globe.pointOfView({ lat: 20, lng: 0, altitude: 2.5 }, 1000);
    }
  }

  private resetGlobeStyles() {
    if (this.globe) this.globe.polygonCapColor(() => 'rgba(255, 255, 255, 0.15)');
  }

  // --- 8. OTROS ---
  regresarMenu() {
    this.router.navigate(['/home']);
  }

  abrirGrafica(nombre: string) {
    this.mostrarDetalle(nombre);
  }

  ngOnDestroy() {
    this.destroyChart();
  }
}
