'use client';

import React, { useState, useEffect } from 'react';
import { 
  BookOpen, Calendar, CheckCircle, Clock, Plus, BookMarked, 
  CalendarDays, ClipboardList, Trash2, Sparkles, LogOut, 
  Lock, Mail, UserPlus, LogIn, ChevronRight, LayoutDashboard,
  Smile, Meh, Frown, Check, CalendarRange, Heart, Stars, Flower2
} from 'lucide-react';
import { supabase } from './lib/supabase';

export default function AppDeEstudio() {
  // Estados de Autenticación
  const [user, setUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [esRegistro, setEsRegistro] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Pestaña Activa en la barra lateral ('dashboard' o 'temas')
  const [pestanaActiva, setPestanaActiva] = useState<'dashboard' | 'temas'>('dashboard');
  
  // Filtro de Agenda ('hoy' | 'manana' | 'semana')
  const [filtroAgenda, setFiltroAgenda] = useState<'hoy' | 'manana' | 'semana'>('hoy');

  // Estados de datos de la App
  const [temas, setTemas] = useState<any[]>([]);
  const [planificacionesFiltradas, setPlanificacionesFiltradas] = useState<any[]>([]);
  const [agendaCompleta, setAgendaCompleta] = useState<any[]>([]);
  const [loadingDatos, setLoadingDatos] = useState(false);

  // Formulario Nuevo Tema
  const [titulo, setTitulo] = useState('');
  const [resumen, setResumen] = useState('');
  const [fechaEstudio, setFechaEstudio] = useState('');
  const [fechaPreRepaso, setFechaPreRepaso] = useState('');
  const [fechaRepaso, setFechaRepaso] = useState('');

  // Control de Sesión
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Recargar datos cuando cambia el usuario o el filtro temporal de la agenda
  useEffect(() => {
    if (user) {
      cargarDatosEstudio();
    }
  }, [user, filtroAgenda]);

  const cargarDatosEstudio = async () => {
    if (!user) return;
    setLoadingDatos(true);
    try {
      // 1. Cargar Temas
      const { data: dataTemas } = await supabase
        .from('temas_estudio')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      setTemas(dataTemas || []);

      // Calcular fechas según filtro
      const hoyObj = new Date();
      const hoyStr = hoyObj.toISOString().split('T')[0];
      
      const mananaObj = new Date();
      mananaObj.setDate(hoyObj.getDate() + 1);
      const mananaStr = mananaObj.toISOString().split('T')[0];

      const semanaObj = new Date();
      semanaObj.setDate(hoyObj.getDate() + 7);
      const semanaStr = semanaObj.toISOString().split('T')[0];

      // 2. Query para Planificación filtrada
      let query = supabase
        .from('planificacion_estudio')
        .select(`
          id, fecha, tipo_sesion, completado, tema_id, efectividad,
          temas_estudio!inner ( id, titulo, resumen, user_id )
        `)
        .eq('temas_estudio.user_id', user.id);

      if (filtroAgenda === 'hoy') {
        query = query.eq('fecha', hoyStr);
      } else if (filtroAgenda === 'manana') {
        query = query.eq('fecha', mananaStr);
      } else if (filtroAgenda === 'semana') {
        query = query.gte('fecha', hoyStr).lte('fecha', semanaStr);
      }

      const { data: dataPlan } = await query.order('fecha', { ascending: true });
      setPlanificacionesFiltradas(dataPlan || []);

      // 3. Agenda Completa
      const { data: dataAgenda } = await supabase
        .from('planificacion_estudio')
        .select(`
          id, fecha, tipo_sesion, completado, efectividad,
          temas_estudio!inner ( titulo, user_id )
        `)
        .eq('temas_estudio.user_id', user.id)
        .order('fecha', { ascending: true });
      setAgendaCompleta(dataAgenda || []);

    } catch (error) {
      console.error("Error cargando datos:", error);
    } finally {
      setLoadingDatos(false);
    }
  };

  // Guardar Tema
  const handleGuardarTema = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!titulo || !fechaEstudio || !fechaPreRepaso || !fechaRepaso) {
      alert("Por favor completa todos los campos del formulario, reina ✨");
      return;
    }

    try {
      const { data: nuevoTema, error: errTema } = await supabase
        .from('temas_estudio')
        .insert([{ titulo, resumen, user_id: user.id }])
        .select()
        .single();

      if (errTema) throw errTema;

      const sesiones = [
        { tema_id: nuevoTema.id, fecha: fechaEstudio, tipo_sesion: 'Estudio Inicial' },
        { tema_id: nuevoTema.id, fecha: fechaPreRepaso, tipo_sesion: 'Pre-Repaso' },
        { tema_id: nuevoTema.id, fecha: fechaRepaso, tipo_sesion: 'Repaso General' }
      ];

      const { error: errPlan } = await supabase.from('planificacion_estudio').insert(sesiones);
      if (errPlan) throw errPlan;

      setTitulo('');
      setResumen('');
      setFechaEstudio('');
      setFechaPreRepaso('');
      setFechaRepaso('');
      
      await cargarDatosEstudio();
    } catch (error) {
      console.error(error);
      alert("Error al guardar el tema.");
    }
  };

  // Guardar Efectividad
  const guardarEfectividad = async (id: string, nivel: 'facil' | 'regular' | 'dificil') => {
    try {
      const { error } = await supabase
        .from('planificacion_estudio')
        .update({ efectividad: nivel, completado: true })
        .eq('id', id);

      if (error) throw error;
      await cargarDatosEstudio();
    } catch (error) {
      console.error(error);
    }
  };

  // Alternar Completado
  const toggleCompletado = async (id: string, estadoActual: boolean) => {
    try {
      const { error } = await supabase
        .from('planificacion_estudio')
        .update({ completado: !estadoActual, efectividad: !estadoActual ? null : undefined })
        .eq('id', id);
      if (error) throw error;
      await cargarDatosEstudio();
    } catch (error) {
      console.error(error);
    }
  };

  // Eliminar Tema por completo
  const eliminarTema = async (id: string) => {
    if (!confirm("¿Estás segura de eliminar este tema y todos sus repasos agendados? 🌸")) return;
    try {
      await supabase.from('temas_estudio').delete().eq('id', id);
      await cargarDatosEstudio();
    } catch (error) {
      console.error(error);
    }
  };

  // Manejo de Registro/Login
  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (esRegistro) {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        alert("¡Cuenta creada con éxito! Ya puedes iniciar sesión 💖");
        setEsRegistro(false);
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (error: any) {
      alert(error.message);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-pink-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-pink-500"></div>
      </div>
    );
  }

  // --- PANTALLA DE ACCESO (LOGIN / REGISTRO) CUTE ---
  if (!user) {
    return (
      <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-pink-200 via-purple-100 to-pink-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white/80 backdrop-blur-md rounded-[2.5rem] p-8 shadow-xl border border-pink-200/60 flex flex-col gap-6 transition-all hover:shadow-pink-200/50">
          <div className="text-center space-y-2">
            <span className="p-3 bg-gradient-to-tr from-pink-400 to-purple-400 rounded-2xl text-white inline-flex shadow-lg shadow-pink-400/20">
              <Stars size={28} />
            </span>
            <h2 className="text-2xl font-black text-slate-800 tracking-tight">
              {esRegistro ? 'Crea tu Cuenta Coqueta' : '¡Hola de nuevo, hermosa!'}
            </h2>
            <p className="text-pink-500 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1">
              <Heart size={12} fill="currentColor" /> SmartStudy Planifier <Heart size={12} fill="currentColor" />
            </p>
          </div>

          <form onSubmit={handleAuth} className="space-y-4">
            <div className="relative">
              <Mail className="absolute left-4 top-3.5 text-pink-300" size={18} />
              <input type="email" required placeholder="Tu correo electrónico" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full text-sm pl-12 pr-4 py-3.5 border border-pink-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-pink-500/10 focus:border-pink-400 text-slate-800 bg-white/70" />
            </div>
            <div className="relative">
              <Lock className="absolute left-4 top-3.5 text-pink-300" size={18} />
              <input type="password" required placeholder="Tu contraseña secreta" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full text-sm pl-12 pr-4 py-3.5 border border-pink-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-pink-500/10 focus:border-pink-400 text-slate-800 bg-white/70" />
            </div>
            <button type="submit" className="w-full bg-gradient-to-r from-pink-400 via-purple-400 to-pink-500 hover:opacity-95 text-white font-bold py-3.5 rounded-2xl text-sm flex items-center justify-center gap-2 transition-all shadow-md shadow-pink-400/20 active:scale-95">
              {esRegistro ? <UserPlus size={16} /> : <LogIn size={16} />}
              {esRegistro ? 'Registrarme ahora' : 'Entrar a mi Estudio'}
            </button>
          </form>
          <button onClick={() => setEsRegistro(!esRegistro)} className="text-xs font-bold text-center text-pink-500 hover:text-pink-600 hover:underline">
            {esRegistro ? '¿Ya tienes cuenta? Ingresa desde aquí' : '¿Primera vez por aquí? Crea una cuenta gratis'}
          </button>
        </div>
      </div>
    );
  }

  // --- INTERFAZ PRINCIPAL DE LA APP DE ESTUDIO (FONDO ROSA PASTEL) ---
  return (
    <div className="min-h-screen bg-pink-50/60 flex text-slate-800 antialiased font-sans">
      
      {/* 1. SIDEBAR IZQUIERDO FIJO CUTE */}
      <aside className="w-64 bg-slate-900 border-r border-pink-100 flex flex-col justify-between p-5 text-white shrink-0 shadow-xl">
        <div className="space-y-8">
          {/* Logo Estilo Coquette */}
          <div className="flex items-center gap-2.5 px-2">
            <span className="p-2 bg-gradient-to-br from-pink-400 to-purple-400 rounded-xl shadow-md text-white">
              <Heart size={18} fill="currentColor" />
            </span>
            <h1 className="text-lg font-black bg-gradient-to-r from-white via-pink-100 to-purple-200 bg-clip-text text-transparent tracking-tight">
              SmartStudy
            </h1>
          </div>

          {/* Menú de Navegación Lateral */}
          <nav className="space-y-1">
            <button 
              onClick={() => setPestanaActiva('dashboard')}
              className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl text-xs font-bold tracking-wide transition-all ${
                pestanaActiva === 'dashboard' 
                  ? 'bg-gradient-to-r from-pink-400 to-purple-400 text-white shadow-md shadow-pink-400/10 border border-pink-300/20' 
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-pink-200'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <LayoutDashboard size={15} /> Panel de Control
              </div>
              <ChevronRight size={12} className={pestanaActiva === 'dashboard' ? 'opacity-100' : 'opacity-0'} />
            </button>

            <button 
              onClick={() => setPestanaActiva('temas')}
              className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl text-xs font-bold tracking-wide transition-all ${
                pestanaActiva === 'temas' 
                  ? 'bg-gradient-to-r from-pink-400 to-purple-400 text-white shadow-md shadow-pink-400/10 border border-pink-300/20' 
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-pink-200'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <ClipboardList size={15} /> Mis Temas Guardados
              </div>
              <div className="flex items-center gap-1.5">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${pestanaActiva === 'temas' ? 'bg-white text-pink-600' : 'bg-slate-800 text-pink-300'}`}>
                  {temas.length}
                </span>
                <ChevronRight size={12} className={pestanaActiva === 'temas' ? 'opacity-100' : 'opacity-0'} />
              </div>
            </button>
          </nav>
        </div>

        {/* Info Usuario / Logout */}
        <div className="border-t border-slate-800 pt-4 space-y-3">
          <div className="px-2 truncate">
            <p className="text-[9px] uppercase font-bold text-pink-400 tracking-widest flex items-center gap-1">
              <Flower2 size={10} /> Estudiante Activa
            </p>
            <p className="text-xs font-semibold text-slate-300 truncate mt-0.5">{user.email}</p>
          </div>
          <button 
            onClick={() => supabase.auth.signOut()}
            className="w-full flex items-center justify-center gap-2 text-xs font-bold bg-pink-500/10 hover:bg-pink-500 border border-pink-500/20 text-pink-300 hover:text-white py-2.5 rounded-xl transition-all"
          >
            <LogOut size={13} /> Salir del Sistema
          </button>
        </div>
      </aside>

      {/* 2. ÁREA DE CONTENIDO PRINCIPAL */}
      <main className="flex-1 p-6 lg:p-8 max-h-screen overflow-y-auto space-y-6">
        
        {/* PESTAÑA A: PANEL DE CONTROL DE BIENVENIDA */}
        {pestanaActiva === 'dashboard' && (
          <div className="space-y-6">
            
            {/* ENCABEZADO DE AGENDA INTELIGENTE */}
            <section className="bg-gradient-to-r from-pink-500 via-purple-600 to-indigo-600 text-white rounded-[2rem] p-6 shadow-xl border border-pink-400/20 relative overflow-hidden">
              <div className="absolute -top-10 -right-10 p-8 opacity-10 text-white pointer-events-none">
                <Stars size={200} />
              </div>
              
              <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <span className="text-pink-100 text-[10px] font-extrabold tracking-widest uppercase flex items-center gap-1.5">
                    <Sparkles size={12} className="animate-pulse" /> Tu Espacio de Productividad
                  </span>
                  <h2 className="text-2xl font-black tracking-tight flex items-center gap-2">¿Qué toca estudiar hoy? 💕</h2>
                </div>

                {/* Filtros de la agenda del día */}
                <div className="bg-black/20 backdrop-blur-md border border-white/10 p-1 rounded-2xl flex items-center gap-1 shrink-0">
                  <button 
                    onClick={() => setFiltroAgenda('hoy')}
                    className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${filtroAgenda === 'hoy' ? 'bg-white text-pink-600 shadow-sm' : 'text-pink-100 hover:text-white'}`}
                  >
                    Hoy
                  </button>
                  <button 
                    onClick={() => setFiltroAgenda('manana')}
                    className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${filtroAgenda === 'manana' ? 'bg-white text-pink-600 shadow-sm' : 'text-pink-100 hover:text-white'}`}
                  >
                    Mañana
                  </button>
                  <button 
                    onClick={() => setFiltroAgenda('semana')}
                    className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${filtroAgenda === 'semana' ? 'bg-white text-pink-600 shadow-sm' : 'text-pink-100 hover:text-white'}`}
                  >
                    Próximos 7 días
                  </button>
                </div>
              </div>

              {/* LISTADO DE TARJETAS FLUIDAS CON HOVER MARCADOS */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5">
                {loadingDatos ? (
                  <div className="md:col-span-2 py-6 text-center text-pink-100 text-xs font-medium">Actualizando tus apuntes hermosos...</div>
                ) : planificacionesFiltradas.length > 0 ? (
                  planificacionesFiltradas.map((plan) => (
                    // TARJETA DE REPASO: Hover cambia color y añade borde rosa destacado
                    <div 
                      key={plan.id} 
                      className={`p-4.5 rounded-2xl border transition-all duration-300 flex flex-col justify-between gap-3 shadow-md hover:shadow-xl hover:scale-[1.01] ${
                        plan.completado 
                          ? 'bg-slate-900/40 border-slate-800 text-slate-400 shadow-inner line-through' 
                          : 'bg-white/10 backdrop-blur-sm border-white/20 hover:bg-white/20 hover:border-pink-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5">
                            <span className={`inline-block text-[8px] font-extrabold px-2 py-0.5 rounded-md uppercase tracking-wide ${
                              plan.tipo_sesion === 'Estudio Inicial' ? 'bg-blue-400/30 text-blue-100' :
                              plan.tipo_sesion === 'Pre-Repaso' ? 'bg-amber-400/30 text-amber-100' :
                              'bg-pink-400/30 text-pink-100 border border-pink-300/30'
                            }`}>
                              {plan.tipo_sesion}
                            </span>
                            {filtroAgenda === 'semana' && (
                              <span className="text-[9px] text-pink-200 font-bold bg-black/20 px-1.5 py-0.5 rounded-md">
                                {plan.fecha}
                              </span>
                            )}
                          </div>
                          <h4 className="font-black text-base text-white tracking-tight">
                            {plan.temas_estudio?.titulo}
                          </h4>
                          {plan.temas_estudio?.resumen && !plan.completado && (
                            <p className="text-xs text-pink-50 line-clamp-2 bg-black/10 p-2 rounded-xl border border-white/5 font-medium italic">
                              "{plan.temas_estudio?.resumen}"
                            </p>
                          )}
                        </div>

                        {/* Checkbox de sesión completada */}
                        <button 
                          onClick={() => toggleCompletado(plan.id, plan.completado)}
                          className={`p-1.5 rounded-xl border transition-all ${
                            plan.completado 
                              ? 'bg-emerald-400 border-emerald-300 text-white shadow-md' 
                              : 'border-white/30 text-white hover:bg-white/20 hover:border-emerald-300'
                          }`}
                        >
                          <Check size={14} />
                        </button>
                      </div>

                      {/* VALORACIONES DE EFECTIVIDAD */}
                      <div className="border-t border-white/10 pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold text-pink-200 flex items-center gap-1">✨ ¿Qué tan bien lo sabías?</span>
                        
                        {plan.efectividad ? (
                          <div className="flex items-center gap-1 font-bold capitalize">
                            {plan.efectividad === 'facil' && <span className="text-emerald-300 bg-emerald-500/20 px-2 py-0.5 rounded-md flex items-center gap-1"><Smile size={12}/> Fácil</span>}
                            {plan.efectividad === 'regular' && <span className="text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded-md flex items-center gap-1"><Meh size={12}/> Regular</span>}
                            {plan.efectividad === 'dificil' && <span className="text-pink-300 bg-pink-500/20 px-2 py-0.5 rounded-md flex items-center gap-1"><Frown size={12}/> Difícil</span>}
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            <button onClick={() => guardarEfectividad(plan.id, 'facil')} className="px-2 py-0.5 bg-emerald-400/20 hover:bg-emerald-400/40 text-emerald-100 rounded-md font-bold transition-all border border-emerald-400/10">🤩 Fácil</button>
                            <button onClick={() => guardarEfectividad(plan.id, 'regular')} className="px-2 py-0.5 bg-amber-400/20 hover:bg-amber-400/40 text-amber-100 rounded-md font-bold transition-all border border-amber-400/10">😐 Regular</button>
                            <button onClick={() => guardarEfectividad(plan.id, 'dificil')} className="px-2 py-0.5 bg-pink-400/20 hover:bg-pink-400/40 text-pink-100 rounded-md font-bold transition-all border border-pink-400/10">🥺 Difícil</button>
                          </div>
                        )}
                      </div>

                    </div>
                  ))
                ) : (
                  <div className="md:col-span-2 py-6 text-center bg-white/5 border border-white/10 rounded-2xl text-pink-100/70 italic text-xs">
                    No hay repasos agendados para este bloque. ¡Tiempo de relajarse o sumar más conocimiento! 🌸
                  </div>
                )}
              </div>
            </section>

            {/* SECCIÓN FORMULARIO ULTRA-UNIFICADO Y EL HISTORIAL COMPLETO */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              
              {/* FORMULARIO UNIFICADO (COMPACTO Y CONTINUO) */}
              {/* CAMBIO: Al pasar el mouse, cambia de color el borde a rosa dulce y destaca suavemente */}
              <div className="bg-white rounded-3xl p-5 border border-pink-100/80 shadow-xl shadow-pink-100/30 transition-all duration-300 hover:border-pink-300 hover:shadow-pink-200/40 group/formulario">
                <div className="flex items-center gap-2 mb-3 border-b border-pink-50 pb-2.5">
                  <span className="p-1.5 bg-pink-50 text-pink-500 rounded-xl group-hover/formulario:bg-pink-100 transition-colors">
                    <BookMarked size={16} />
                  </span>
                  <h3 className="text-sm font-black text-slate-800 group-hover/formulario:text-pink-600 transition-colors">Configurar Nuevo Tema</h3>
                </div>

                <form onSubmit={handleGuardarTema} className="space-y-3">
                  <div>
                    <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wide mb-0.5">Título del Contenido</label>
                    <input 
                      type="text" required placeholder="Ej: Anatomía: Sistema Nervioso" value={titulo} onChange={(e) => setTitulo(e.target.value)}
                      className="w-full text-xs p-2.5 border border-pink-100 rounded-xl bg-pink-50/30 text-slate-800 focus:outline-none focus:ring-4 focus:ring-pink-500/5 focus:border-pink-300 focus:bg-white hover:border-pink-200 transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wide mb-0.5">Notas o Resumen Corto</label>
                    <textarea 
                      rows={2} placeholder="Escribe puntos clave o conceptos principales..." value={resumen} onChange={(e) => setResumen(e.target.value)}
                      className="w-full text-xs p-2.5 border border-pink-100 rounded-xl bg-pink-50/30 text-slate-800 focus:outline-none focus:ring-4 focus:ring-pink-500/5 focus:border-pink-300 focus:bg-white hover:border-pink-200 transition-all resize-none"
                    />
                  </div>

                  {/* CONTENEDOR INTEGRADO SIN ESPACIOS TOSCOS */}
                  {/* CAMBIO: Se integran los inputs directamente simulando un bloque unificado */}
                  <div className="bg-pink-50/40 border border-pink-100/60 rounded-xl p-3.5 mt-1 space-y-2.5 transition-colors group-hover/formulario:bg-pink-50/60">
                    <p className="text-[11px] font-black text-pink-600 flex items-center gap-1 uppercase tracking-wide">
                      <Calendar size={12} /> Fechas de Cronograma
                    </p>
                    
                    <div className="grid grid-cols-1 gap-2">
                      <div>
                        <label className="block text-[9px] font-bold text-slate-500 mb-0.5">1. Estudio Inicial</label>
                        <input type="date" required value={fechaEstudio} onChange={(e) => setFechaEstudio(e.target.value)} className="w-full text-xs px-2.5 py-1.5 border border-pink-100 rounded-lg bg-white text-slate-800 focus:ring-2 focus:ring-pink-400/20 focus:border-pink-300 outline-none transition-all" />
                      </div>

                      <div>
                        <label className="block text-[9px] font-bold text-slate-500 mb-0.5">2. Pre-Repaso (Ej: +3 días)</label>
                        <input type="date" required value={fechaPreRepaso} onChange={(e) => setFechaPreRepaso(e.target.value)} className="w-full text-xs px-2.5 py-1.5 border border-pink-100 rounded-lg bg-white text-slate-800 focus:ring-2 focus:ring-pink-400/20 focus:border-pink-300 outline-none transition-all" />
                      </div>

                      <div>
                        <label className="block text-[9px] font-bold text-slate-500 mb-0.5">3. Repaso General (Ej: +7 días)</label>
                        <input type="date" required value={fechaRepaso} onChange={(e) => setFechaRepaso(e.target.value)} className="w-full text-xs px-2.5 py-1.5 border border-pink-100 rounded-lg bg-white text-slate-800 focus:ring-2 focus:ring-pink-400/20 focus:border-pink-300 outline-none transition-all" />
                      </div>
                    </div>
                  </div>

                  <button type="submit" className="w-full bg-gradient-to-r from-pink-400 to-purple-500 hover:from-pink-500 hover:to-purple-600 text-white font-bold py-3 rounded-xl text-xs uppercase tracking-widest flex items-center justify-center gap-1.5 transition-all shadow-md shadow-pink-400/10 active:scale-95">
                    <Plus size={13} /> Agendar Tema
                  </button>
                </form>
              </div>

              {/* HISTORIAL COMPLETO DE REPASOS */}
              <div className="lg:col-span-2 bg-white rounded-3xl p-5 border border-pink-100/80 shadow-xl shadow-pink-100/30 transition-all duration-300 hover:border-pink-200 group/agenda">
                <div className="flex items-center gap-2 mb-3 border-b border-pink-50 pb-2.5">
                  <span className="p-1.5 bg-amber-50 text-amber-500 rounded-xl group-hover/agenda:bg-amber-100 transition-colors">
                    <CalendarRange size={16} />
                  </span>
                  <h3 className="text-sm font-black text-slate-800 group-hover/agenda:text-amber-600 transition-colors">Historial Completo de Repasos</h3>
                </div>

                <div className="space-y-2 max-h-[330px] overflow-y-auto pr-1">
                  {agendaCompleta.map((item) => (
                    // CADA ELEMENTO: Hover cambia contorno a rosa y resalta fondo
                    <div key={item.id} className="p-3 bg-slate-50 border border-pink-100/20 rounded-xl flex items-center justify-between text-xs font-medium hover:bg-pink-50/40 hover:border-pink-200 hover:shadow-sm transition-all duration-200">
                      <div className="flex items-center gap-3">
                        <span className="text-slate-500 bg-white border border-pink-100 px-2 py-0.5 rounded-lg font-mono font-bold text-[10px]">
                          {item.fecha}
                        </span>
                        <div>
                          <p className="font-bold text-slate-800 text-xs sm:text-sm">{item.temas_estudio?.titulo}</p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <p className={`text-[8px] uppercase tracking-wider font-black ${
                              item.tipo_sesion === 'Estudio Inicial' ? 'text-blue-500' :
                              item.tipo_sesion === 'Pre-Repaso' ? 'text-amber-500' : 'text-pink-500'
                            }`}>
                              {item.tipo_sesion}
                            </p>
                            {item.efectividad && (
                              <span className="text-[8px] bg-pink-100/60 text-pink-600 px-1 rounded font-extrabold capitalize">
                                Confianza: {item.efectividad}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-wide ${
                        item.completado ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-slate-200 text-slate-400'
                      }`}>
                        {item.completado ? 'Hecho' : 'Pendiente'}
                      </span>
                    </div>
                  ))}
                  {agendaCompleta.length === 0 && (
                    <p className="text-center text-xs text-slate-400 py-8 italic">No hay registros cargados en tu calendario.</p>
                  )}
                </div>
              </div>

            </div>

          </div>
        )}

        {/* PESTAÑA B: VENTANA COMPLETAMENTE SEPARADA ("MIS TEMAS GUARDADOS") */}
        {pestanaActiva === 'temas' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl p-5 border border-pink-100 shadow-xl shadow-pink-100/20 transition-all hover:border-pink-200 group/baul">
              <div className="flex items-center justify-between border-b border-pink-50 pb-3 mb-4">
                <div className="flex items-center gap-2.5">
                  <span className="p-2 bg-pink-50 text-pink-500 rounded-xl group-hover/baul:bg-pink-100 transition-colors">
                    <ClipboardList size={20} />
                  </span>
                  <div>
                    <h2 className="text-lg font-black text-slate-800 group-hover/baul:text-pink-600 transition-colors">Baúl de Temas Registrados</h2>
                    <p className="text-[11px] text-slate-400 font-medium">Todos los contenidos almacenados en tu base de datos</p>
                  </div>
                </div>
                <span className="text-[10px] font-black bg-pink-50 border border-pink-100 text-pink-600 px-3 py-1 rounded-full">
                  Total: {temas.length} Materias
                </span>
              </div>

              {/* GRILLA DE MATERIAS GUARDADAS */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {temas.map((tema) => (
                  // TARJETA DE TEMA: Al pasar el mouse, resalta contorno en rosa y se eleva
                  <div key={tema.id} className="p-4 bg-slate-50/50 hover:bg-white border border-pink-100/30 hover:border-pink-300 rounded-2xl flex flex-col justify-between gap-3 shadow-sm hover:shadow-xl hover:scale-[1.01] transition-all duration-300 group/tarjetaTema">
                    <div className="space-y-1.5">
                      <h4 className="font-black text-slate-800 text-base tracking-tight group-hover/tarjetaTema:text-pink-600 transition-colors">
                        {tema.titulo}
                      </h4>
                      {tema.resumen ? (
                        <p className="text-xs text-slate-500 font-medium leading-relaxed bg-pink-50/30 p-2.5 border border-pink-100/40 rounded-xl italic">
                          "{tema.resumen}"
                        </p>
                      ) : (
                        <p className="text-xs text-slate-400 italic px-1">Sin notas añadidas.</p>
                      )}
                    </div>
                    
                    <div className="flex justify-between items-center border-t border-slate-100 pt-2 mt-1">
                      <span className="text-[9px] text-slate-400 font-bold">
                        Añadido: {new Date(tema.created_at).toLocaleDateString()}
                      </span>
                      {/* Botón de borrado estético */}
                      <button 
                        onClick={() => eliminarTema(tema.id)} 
                        className="text-slate-300 hover:text-pink-500 p-1 bg-white border border-slate-100 rounded-xl hover:bg-pink-50 hover:border-pink-200 transition-all shadow-sm"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}

                {temas.length === 0 && (
                  <div className="col-span-full py-12 text-center text-pink-400 bg-pink-50/30 border border-dashed border-pink-200 rounded-2xl italic text-xs">
                    Aún no posees materias ingresadas. ¡Vuelve al Panel de Control para añadir la primera! 💖
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}