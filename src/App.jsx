import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient';
import { 
  Recycle, Users, Truck, QrCode, CheckCircle, 
  ShieldCheck, LogOut, ArrowRight, DollarSign, Tag, CreditCard, Leaf, Sparkles, AlertCircle,
  MapPin, Calendar, Clock, Navigation
} from 'lucide-react';

export default function App() {
  const [vista, setVista] = useState('landing'); // 'landing', 'auth', 'cliente', 'admin'
  const [modoAuth, setModoAuth] = useState('login');
  const [cargando, setCargando] = useState(false);

  // Pestaña activa dentro del panel Comerciante: 'recojo', 'mapa', 'calendario'
  const [tabCliente, setTabCliente] = useState('recojo');
  const [puntoSeleccionado, setPuntoSeleccionado] = useState(0);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nombre, setNombre] = useState('');
  const [dni, setDni] = useState('');
  const [telefono, setTelefono] = useState('');
  const [puesto, setPuesto] = useState('');
  const [codigoVecino, setCodigoVecino] = useState('');

  const [perfil, setPerfil] = useState(null);
  const [tipoResiduo, setTipoResiduo] = useState('organicos');
  const [solicitudes, setSolicitudes] = useState([]);
  const [pagos, setPagos] = useState([]);
  const [modalPago, setModalPago] = useState(false);
  const [numOperacion, setNumOperacion] = useState('');

  // Estado del Modal Personalizado Estético + Sonido
  const [alertaModal, setAlertaModal] = useState({
    abierto: false,
    tipo: 'exito',
    titulo: '',
    mensaje: '',
    detalle: ''
  });

  // Datos de Puntos Verdes del Mercado para el Mapa Interactivo
  const puntosVerdes = [
    { id: 0, nombre: 'Punto Verde Principal - Puerta 1', zona: 'Pasadizo A y B', horario: '06:00 AM - 08:00 PM', estado: 'Abierto • Recolector cerca', x: '28%', y: '34%', tipos: 'Orgánicos y Reciclables' },
    { id: 1, nombre: 'Acopio Central - Zona Carnes y Verduras', zona: 'Pasadizo C y D', horario: '07:00 AM - 07:00 PM', estado: 'Abierto • Capacidad 80%', x: '62%', y: '48%', tipos: 'Orgánicos y No Reciclables' },
    { id: 2, nombre: 'Estación Eco-Plástico y Cartón', zona: 'Almacén Norte', horario: '08:00 AM - 06:00 PM', estado: 'Abierto • Bono doble reciclaje', x: '45%', y: '72%', tipos: 'Reciclables y Especiales' }
  ];

  // Cronograma Semanal para la pestaña Calendario
  const cronogramaSemanal = [
    { dia: 'Lunes', turnoMañana: '08:00 AM - Orgánicos', turnoTarde: '04:00 PM - General', activo: true },
    { dia: 'Martes', turnoMañana: '08:00 AM - Reciclables', turnoTarde: '04:00 PM - Orgánicos', activo: true },
    { dia: 'Miércoles', turnoMañana: '08:00 AM - Orgánicos', turnoTarde: '04:00 PM - General', activo: true },
    { dia: 'Jueves', turnoMañana: '08:00 AM - Reciclables', turnoTarde: '04:00 PM - Orgánicos', activo: true },
    { dia: 'Viernes', turnoMañana: '08:00 AM - Orgánicos', turnoTarde: '04:00 PM - Especiales', activo: true },
    { dia: 'Sábado', turnoMañana: '07:30 AM - Limpieza Total', turnoTarde: '05:00 PM - Cierre', activo: true },
    { dia: 'Domingo', turnoMañana: 'Solo emergencias (Ticket)', turnoTarde: 'Sin ruta regular', activo: false }
  ];

  const reproducirSonidoEco = (tipo = 'exito') => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      const ahora = ctx.currentTime;

      const notas = tipo === 'aviso' 
        ? [440, 349.23] 
        : [523.25, 659.25, 783.99, 1046.50];

      notas.forEach((frecuencia, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(frecuencia, ahora + i * 0.09);

        gain.gain.setValueAtTime(0.001, ahora + i * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.18, ahora + i * 0.09 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, ahora + i * 0.09 + 0.45);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ahora + i * 0.09);
        osc.stop(ahora + i * 0.09 + 0.46);
      });
    } catch (e) {}
  };

  const mostrarNotificacion = (titulo, mensaje, tipo = 'exito', detalle = '') => {
    reproducirSonidoEco(tipo);
    setAlertaModal({ abierto: true, tipo, titulo, mensaje, detalle });
  };

  useEffect(() => {
    const sesionGuardada = localStorage.getItem('basurapp_usuario_id');
    if (sesionGuardada) {
      cargarPerfil(sesionGuardada);
    }
  }, []);

  useEffect(() => {
    if (vista === 'cliente' || vista === 'admin') {
      cargarDatosOperativos();

      const canal = supabase
        .channel('cambios-basurapp')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'solicitudes' }, () => cargarDatosOperativos())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'pagos' }, () => cargarDatosOperativos())
        .subscribe();

      return () => { supabase.removeChannel(canal); };
    }
  }, [vista]);

  const cargarPerfil = async (userId) => {
    const { data } = await supabase
      .from('perfiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (data) {
      setPerfil(data);
      setVista(data.rol === 'admin' ? 'admin' : 'cliente');
    } else {
      localStorage.removeItem('basurapp_usuario_id');
    }
  };

  const cargarDatosOperativos = async () => {
    const { data: solData } = await supabase.from('solicitudes').select('*').order('created_at', { ascending: false });
    if (solData) setSolicitudes(solData);

    const { data: pagData } = await supabase.from('pagos').select('*').order('created_at', { ascending: false });
    if (pagData) setPagos(pagData);
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    setCargando(true);

    try {
      if (modoAuth === 'registro') {
        if (!/^\d{8}$/.test(dni.trim())) {
          throw new Error('El número de DNI debe tener exactamente 8 dígitos.');
        }

        const { data: dniExistente } = await supabase
          .from('perfiles')
          .select('id')
          .eq('dni', dni.trim())
          .maybeSingle();

        if (dniExistente) {
          throw new Error('Este número de DNI ya está registrado. Cada persona solo puede reclamar los 2 recojos gratis una vez.');
        }

        const { data: emailExistente } = await supabase
          .from('perfiles')
          .select('id')
          .eq('email', email.trim().toLowerCase())
          .maybeSingle();

        if (emailExistente) {
          throw new Error('Este correo electrónico ya tiene una cuenta registrada. Inicia sesión.');
        }

        let descuentoInicial = 0.00;
        if (codigoVecino.trim() !== '') {
          const { data: vecino } = await supabase
            .from('perfiles')
            .select('id, descuento_referido')
            .eq('codigo_referido', codigoVecino.trim().toUpperCase())
            .maybeSingle();

          if (!vecino) {
            throw new Error('El código de referido ingresado no es válido.');
          }

          descuentoInicial = 2.00;
          const nuevoDescVecino = (parseFloat(vecino.descuento_referido) || 0) + 2.00;
          await supabase.from('perfiles').update({ descuento_referido: nuevoDescVecino }).eq('id', vecino.id);
        }

        const primerNombre = nombre.trim().split(' ')[0].toUpperCase();
        const codigoPropio = `${primerNombre}-${Math.floor(100 + Math.random() * 900)}`;

        const { data: nuevoPerfil, error: insertError } = await supabase
          .from('perfiles')
          .insert([{
            nombre: nombre.trim(),
            dni: dni.trim(),
            email: email.trim().toLowerCase(),
            password: password,
            telefono: telefono.replace(/\s+/g, ''),
            puesto: puesto.trim() || 'Pasadizo General',
            rol: 'comerciante',
            tickets: 2,
            plan_semanal: false,
            codigo_referido: codigoPropio,
            descuento_referido: descuentoInicial
          }])
          .select()
          .single();

        if (insertError) throw insertError;

        localStorage.setItem('basurapp_usuario_id', nuevoPerfil.id);
        setPerfil(nuevoPerfil);
        setVista('cliente');
        mostrarNotificacion(
          '¡Bienvenido a BasurApp!',
          `¡Hola ${nuevoPerfil.nombre}! Tu cuenta fue creada con éxito y ya tienes tus 2 primeros recojos GRATIS.`,
          'sorpresa',
          `Tu código de referido: ${codigoPropio}`
        );

      } else {
        const { data: usuario, error: loginError } = await supabase
          .from('perfiles')
          .select('*')
          .eq('email', email.trim().toLowerCase())
          .eq('password', password)
          .maybeSingle();

        if (loginError || !usuario) {
          throw new Error('Correo o contraseña incorrectos.');
        }

        localStorage.setItem('basurapp_usuario_id', usuario.id);
        setPerfil(usuario);
        setVista(usuario.rol === 'admin' ? 'admin' : 'cliente');
        reproducirSonidoEco('exito');
      }
    } catch (error) {
      mostrarNotificacion('Atención', error.message, 'aviso');
    } finally {
      setCargando(false);
    }
  };

  const cerrarSesion = () => {
    localStorage.removeItem('basurapp_usuario_id');
    setPerfil(null);
    setVista('landing');
  };

  const handleSolicitarRecojo = async () => {
    if (!perfil.plan_semanal && perfil.tickets <= 0) {
      mostrarNotificacion(
        'Saldo de Tíckets Agotado',
        'Recarga tu paquete de 6 tíckets por S/ 10.00 con Yape o Plin para continuar.',
        'aviso'
      );
      setModalPago(true);
      return;
    }

    if (!perfil.plan_semanal) {
      const nuevosTickets = perfil.tickets - 1;
      await supabase.from('perfiles').update({ tickets: nuevosTickets }).eq('id', perfil.id);
      setPerfil({ ...perfil, tickets: nuevosTickets });
    }

    await supabase.from('solicitudes').insert([{
      comerciante_id: perfil.id,
      cliente_nombre: perfil.nombre,
      puesto: perfil.puesto,
      residuo: tipoResiduo.toUpperCase(),
      modalidad: perfil.plan_semanal ? 'Plan Semanal' : 'Ticket Prepago',
      estado: 'Pendiente'
    }]);

    cargarDatosOperativos();
    mostrarNotificacion(
      '¡Recojo Solicitado!',
      `¡Hola ${perfil.nombre}! Nuestro equipo ecológico ya recibió tu alerta y va en camino a tu puesto.`,
      'sorpresa',
      `Puesto: ${perfil.puesto} • Residuo: ${tipoResiduo.toUpperCase()}`
    );
  };

  const handleRecargar = async (concepto, metodo) => {
    if (!numOperacion.trim()) {
      mostrarNotificacion('Falta N° de Operación', 'Por favor ingresa el código de operación de tu Yape o Plin.', 'aviso');
      return;
    }

    const descuento = parseFloat(perfil.descuento_referido) || 0;
    const montoAPagar = Math.max(0, 10.00 - descuento);

    const updates = { descuento_referido: 0 };
    if (concepto === 'Pack 6 Tickets') {
      updates.tickets = perfil.tickets + 6;
    } else {
      updates.plan_semanal = true;
    }

    await supabase.from('perfiles').update(updates).eq('id', perfil.id);
    setPerfil({ ...perfil, ...updates });

    await supabase.from('pagos').insert([{
      comerciante_id: perfil.id,
      cliente_nombre: perfil.nombre,
      codigo_operacion: numOperacion.trim(),
      concepto,
      metodo,
      monto: montoAPagar,
      estado: 'Confirmado'
    }]);

    setNumOperacion('');
    setModalPago(false);
    cargarDatosOperativos();
    mostrarNotificacion(
      '¡Recarga Exitosa!',
      `Tu pago de S/ ${montoAPagar.toFixed(2)} vía ${metodo} fue acreditado.`,
      'sorpresa',
      `Servicio: ${concepto}`
    );
  };

  const avanzarEstadoRecojo = async (id, estadoActual) => {
    const siguiente = estadoActual === 'Pendiente' ? 'En camino' : 'Completado';
    await supabase.from('solicitudes').update({ estado: siguiente }).eq('id', id);
    reproducirSonidoEco('exito');
    cargarDatosOperativos();
  };

  const FondoEcologico = () => (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0 opacity-[0.06]">
      <Recycle className="w-96 h-96 text-[#1B5E20] absolute -top-16 -left-16 rotate-12" />
      <Leaf className="w-80 h-80 text-[#2E7D32] absolute top-1/3 -right-20 -rotate-12" />
      <Recycle className="w-72 h-72 text-[#1B5E20] absolute -bottom-16 left-1/4 rotate-45" />
    </div>
  );

  const ModalNotificacionEco = () => {
    if (!alertaModal.abierto) return null;
    const esAviso = alertaModal.tipo === 'aviso';

    return (
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
        <div className="relative bg-white max-w-sm w-full rounded-3xl shadow-2xl overflow-hidden border-2 border-green-200 text-center">
          <div className={`relative p-6 text-white overflow-hidden ${
            esAviso 
              ? 'bg-gradient-to-br from-amber-600 to-orange-700' 
              : 'bg-gradient-to-br from-[#1B5E20] via-[#2E7D32] to-[#43A047]'
          }`}>
            <Recycle className="w-28 h-28 text-white/10 absolute -right-6 -bottom-6 rotate-12" />
            <Leaf className="w-20 h-20 text-white/10 absolute -left-4 -top-4 -rotate-12" />

            <div className="relative z-10 w-16 h-16 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-inner">
              {esAviso ? (
                <AlertCircle className="w-9 h-9 text-white" />
              ) : (
                <div className="relative">
                  <Truck className="w-9 h-9 text-white" />
                  <Sparkles className="w-4 h-4 text-yellow-300 absolute -top-2 -right-2 animate-pulse" />
                </div>
              )}
            </div>
            <h3 className="relative z-10 text-xl font-extrabold tracking-tight">{alertaModal.titulo}</h3>
          </div>

          <div className="p-6 bg-gradient-to-b from-white to-[#F4F8F5]">
            <p className="text-gray-700 text-sm leading-relaxed font-medium">
              {alertaModal.mensaje}
            </p>

            {alertaModal.detalle && (
              <div className="mt-3 bg-green-100/80 border border-green-200 text-[#1B5E20] text-xs font-bold py-2 px-3 rounded-xl">
                {alertaModal.detalle}
              </div>
            )}

            <button
              onClick={() => setAlertaModal({ ...alertaModal, abierto: false })}
              className={`mt-6 w-full py-3 rounded-xl font-bold text-sm text-white shadow-md transition transform active:scale-95 ${
                esAviso 
                  ? 'bg-amber-600 hover:bg-amber-700' 
                  : 'bg-[#2E7D32] hover:bg-[#1B5E20]'
              }`}
            >
              ¡Entendido!
            </button>
          </div>
        </div>
      </div>
    );
  };

  // ==========================================
  // VISTA 1: LANDING PAGE
  // ==========================================
  if (vista === 'landing') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#F4F8F5] via-[#E8F5E9] to-[#F1F8E9] text-gray-800 font-sans relative">
        <FondoEcologico />
        <ModalNotificacionEco />

        <nav className="bg-white/90 backdrop-blur-md shadow-sm px-6 py-4 flex justify-between items-center sticky top-0 z-10">
          <div className="flex items-center gap-2 text-[#1B5E20] font-bold text-2xl">
            <Recycle className="w-8 h-8 text-[#2E7D32]" />
            <span>BasurApp</span>
          </div>
          <div className="flex gap-3">
            <button onClick={() => { setModoAuth('login'); setVista('auth'); }}
              className="border border-[#2E7D32] text-[#2E7D32] hover:bg-green-50 px-4 py-2 rounded-lg text-sm font-semibold transition">
              Iniciar Sesión
            </button>
            <button onClick={() => { setModoAuth('registro'); setVista('auth'); }}
              className="bg-[#2E7D32] hover:bg-[#1B5E20] text-white px-4 py-2 rounded-lg text-sm font-semibold transition">
              Regístrate Gratis
            </button>
          </div>
        </nav>

        <header className="relative z-10 max-w-6xl mx-auto px-6 py-16 grid md:grid-cols-2 gap-12 items-center">
          <div>
            <span className="bg-green-200/80 text-[#1B5E20] text-xs font-bold px-3 py-1.5 rounded-full uppercase inline-flex items-center gap-1.5">
              <Leaf className="w-3.5 h-3.5" /> 2 primeros recojos GRATIS al registrarte
            </span>
            <h1 className="text-4xl md:text-5xl font-extrabold text-[#1B5E20] mt-4 leading-tight">
              Nunca más pierdas el día de tu recojo
            </h1>
            <p className="text-gray-700 mt-4 text-lg">
              Tarifa plana semanal de <strong>S/ 10.00</strong> (Lunes a Sábado) o paquetes prepago de <strong>6 tickets por S/ 10.00</strong> vía Yape o Plin.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <button onClick={() => { setModoAuth('registro'); setVista('auth'); }}
                className="bg-[#2E7D32] hover:bg-[#1B5E20] text-white px-6 py-3.5 rounded-xl font-bold flex items-center gap-2 shadow-lg transition">
                Reclamar mis 2 Recojos Gratis <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="bg-white/95 backdrop-blur-sm p-8 rounded-3xl shadow-xl border border-green-100">
            <h3 className="font-bold text-xl text-[#1B5E20] mb-4">Separa correctamente tus residuos</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-green-600 text-white p-4 rounded-2xl shadow-sm">
                <p className="font-bold">Orgánicos</p>
                <p className="text-xs text-green-100 mt-1">Restos de comida, hojas</p>
              </div>
              <div className="bg-blue-600 text-white p-4 rounded-2xl shadow-sm">
                <p className="font-bold">Reciclables</p>
                <p className="text-xs text-blue-100 mt-1">Plástico, papel, vidrio, metal</p>
              </div>
              <div className="bg-amber-800 text-white p-4 rounded-2xl shadow-sm">
                <p className="font-bold">No reciclables</p>
                <p className="text-xs text-amber-100 mt-1">Papel sucio, envolturas</p>
              </div>
              <div className="bg-orange-500 text-white p-4 rounded-2xl shadow-sm">
                <p className="font-bold">Especiales</p>
                <p className="text-xs text-orange-100 mt-1">Pilas, electrónicos</p>
              </div>
            </div>
          </div>
        </header>
      </div>
    );
  }

  // ==========================================
  // VISTA 2: LOGIN Y REGISTRO
  // ==========================================
  if (vista === 'auth') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#F4F8F5] to-[#E8F5E9] flex items-center justify-center p-4 relative">
        <FondoEcologico />
        <ModalNotificacionEco />
        <div className="relative z-10 bg-white max-w-md w-full rounded-3xl shadow-xl p-8 border border-green-100">
          <button onClick={() => setVista('landing')} className="text-xs text-gray-500 hover:underline mb-4 block">
            ← Volver al inicio
          </button>
          <div className="flex items-center gap-2 text-[#1B5E20] font-bold text-2xl mb-1">
            <Recycle className="w-7 h-7 text-[#2E7D32]" />
            <span>BasurApp</span>
          </div>
          <h2 className="text-lg font-bold text-gray-800">
            {modoAuth === 'login' ? 'Ingresa a tu cuenta' : 'Regístrate y gana 2 recojos gratis'}
          </h2>

          <form onSubmit={handleAuth} className="mt-5 space-y-3.5">
            {modoAuth === 'registro' && (
              <>
                <div>
                  <label className="text-xs font-bold text-gray-600">Nombre Completo</label>
                  <input type="text" required value={nombre} onChange={(e) => setNombre(e.target.value)}
                    placeholder="Ej: Andrea Saldaña" className="w-full mt-1 p-2.5 border rounded-xl text-sm" />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-gray-600 flex items-center gap-1">
                      <CreditCard className="w-3.5 h-3.5 text-[#2E7D32]" /> DNI (8 dígitos)
                    </label>
                    <input type="text" required maxLength={8} value={dni} onChange={(e) => setDni(e.target.value.replace(/\D/g, ''))}
                      placeholder="75838960" className="w-full mt-1 p-2.5 border rounded-xl text-sm font-mono" />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-600">Celular (Yape/Plin)</label>
                    <input type="text" required maxLength={9} value={telefono} onChange={(e) => setTelefono(e.target.value.replace(/\D/g, ''))}
                      placeholder="999888777" className="w-full mt-1 p-2.5 border rounded-xl text-sm" />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-600">Puesto / Pasadizo</label>
                  <input type="text" required value={puesto} onChange={(e) => setPuesto(e.target.value)}
                    placeholder="Pasadizo B - Puesto 14" className="w-full mt-1 p-2.5 border rounded-xl text-sm" />
                </div>
              </>
            )}

            <div>
              <label className="text-xs font-bold text-gray-600">Correo Electrónico</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                placeholder="ejemplo@gmail.com" className="w-full mt-1 p-2.5 border rounded-xl text-sm" />
            </div>

            <div>
              <label className="text-xs font-bold text-gray-600">Contraseña</label>
              <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
                placeholder="Ingresa tu contraseña" className="w-full mt-1 p-2.5 border rounded-xl text-sm" />
            </div>

            {modoAuth === 'registro' && (
              <div className="bg-green-50 p-3 rounded-xl border border-green-200">
                <label className="text-xs font-bold text-[#1B5E20] flex items-center gap-1">
                  <Tag className="w-3.5 h-3.5" /> Código de Referido de Vecino (Opcional)
                </label>
                <input type="text" value={codigoVecino} onChange={(e) => setCodigoVecino(e.target.value)}
                  placeholder="Ej: ANGEL-001" className="w-full mt-1 p-2 bg-white border rounded-lg text-xs uppercase" />
                <p className="text-[11px] text-green-700 mt-1">Gana <strong>S/ 2.00 de descuento</strong> en tu próxima compra de tickets.</p>
              </div>
            )}

            <button disabled={cargando} type="submit"
              className="w-full bg-[#2E7D32] hover:bg-[#1B5E20] text-white py-3.5 rounded-xl font-bold text-sm transition">
              {cargando ? 'Procesando...' : (modoAuth === 'login' ? 'Ingresar' : 'Crear Cuenta y Activar 2 Recojos Gratis')}
            </button>
          </form>

          <p className="text-center text-xs text-gray-500 mt-5">
            {modoAuth === 'login' ? '¿Eres usuario nuevo?' : '¿Ya tienes cuenta?'}{' '}
            <button onClick={() => setModoAuth(modoAuth === 'login' ? 'registro' : 'login')} className="text-[#2E7D32] font-bold underline">
              {modoAuth === 'login' ? 'Regístrate y gana 2 recojos gratis' : 'Inicia sesión'}
            </button>
          </p>
        </div>
      </div>
    );
  }

  // ==========================================
  // VISTA 3: PANEL CLIENTE (CON PESTAÑAS RECOJO, MAPA Y CALENDARIO)
  // ==========================================
  if (vista === 'cliente' && perfil) {
    const descuento = parseFloat(perfil.descuento_referido) || 0;
    const precioConDescuento = Math.max(0, 10.00 - descuento).toFixed(2);
    const puntoActual = puntosVerdes[puntoSeleccionado];

    return (
      <div className="min-h-screen bg-gradient-to-br from-[#F4F8F5] via-[#E8F5E9] to-[#F1F8E9] flex flex-col relative">
        <FondoEcologico />
        <ModalNotificacionEco />

        {/* Barra Superior */}
        <header className="relative z-10 bg-gradient-to-r from-[#1B5E20] to-[#2E7D32] text-white px-6 py-4 flex justify-between items-center shadow-md">
          <div className="flex items-center gap-2 font-bold text-xl">
            <Recycle className="w-6 h-6 text-green-300" />
            <span>BasurApp | Comerciante</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm hidden sm:inline"><strong>{perfil.nombre}</strong> • DNI: {perfil.dni}</span>
            <button onClick={cerrarSesion} className="bg-green-900/60 hover:bg-green-900 px-3 py-1.5 rounded-lg text-xs flex items-center gap-1 transition">
              <LogOut className="w-4 h-4" /> Salir
            </button>
          </div>
        </header>

        {/* Barra de Navegación por Pestañas (Recojo / Mapa / Calendario) */}
        <div className="relative z-10 bg-white/90 backdrop-blur-sm border-b border-green-100 px-6">
          <div className="max-w-5xl mx-auto flex gap-2 overflow-x-auto py-2.5">
            <button
              onClick={() => setTabCliente('recojo')}
              className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition whitespace-nowrap ${
                tabCliente === 'recojo' 
                  ? 'bg-[#2E7D32] text-white shadow-sm' 
                  : 'text-gray-600 hover:bg-green-50'
              }`}
            >
              <Truck className="w-4 h-4" /> Solicitar Recojo
            </button>

            <button
              onClick={() => setTabCliente('mapa')}
              className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition whitespace-nowrap ${
                tabCliente === 'mapa' 
                  ? 'bg-[#2E7D32] text-white shadow-sm' 
                  : 'text-gray-600 hover:bg-green-50'
              }`}
            >
              <MapPin className="w-4 h-4" /> Mapa de Puntos Verdes
            </button>

            <button
              onClick={() => setTabCliente('calendario')}
              className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition whitespace-nowrap ${
                tabCliente === 'calendario' 
                  ? 'bg-[#2E7D32] text-white shadow-sm' 
                  : 'text-gray-600 hover:bg-green-50'
              }`}
            >
              <Calendar className="w-4 h-4" /> Calendario de Recojo
            </button>
          </div>
        </div>

        {/* CONTENIDO DE LA PESTAÑA 1: SOLICITAR RECOJO */}
        {tabCliente === 'recojo' && (
          <main className="relative z-10 max-w-5xl w-full mx-auto p-6 grid md:grid-cols-3 gap-6">
            <div className="md:col-span-2 space-y-6">
              <div className="bg-white/95 backdrop-blur-sm p-6 rounded-2xl shadow-sm border border-green-100 flex flex-wrap justify-between items-center gap-4">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Tu Saldo Disponible</p>
                  {perfil.plan_semanal ? (
                    <p className="text-2xl font-extrabold text-[#2E7D32] mt-1">Plan Semanal Activo (Lun - Sáb)</p>
                  ) : (
                    <p className="text-3xl font-extrabold text-[#1B5E20] mt-1">{perfil.tickets} <span className="text-base font-normal text-gray-600">tíckets digitales</span></p>
                  )}
                  {descuento > 0 && (
                    <p className="text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded mt-2 inline-block font-semibold">
                      🎉 Descuento acumulado: S/ {descuento.toFixed(2)} (Pagarás S/ {precioConDescuento})
                    </p>
                  )}
                </div>
                <button onClick={() => setModalPago(true)}
                  className="bg-[#742284] hover:bg-[#5c1a69] text-white px-5 py-3 rounded-xl font-bold text-sm flex items-center gap-2 shadow transition">
                  <QrCode className="w-5 h-5" /> Comprar Tickets (Yape/Plin)
                </button>
              </div>

              <div className="bg-white/95 backdrop-blur-sm p-6 rounded-2xl shadow-sm border border-green-100">
                <h2 className="font-bold text-lg text-gray-800 mb-3">1. ¿Qué residuo vas a entregar?</h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
                  {[
                    { id: 'organicos', nombre: 'Orgánicos', color: 'bg-green-600' },
                    { id: 'reciclables', nombre: 'Reciclables', color: 'bg-blue-600' },
                    { id: 'no_reciclables', nombre: 'No Reciclables', color: 'bg-amber-800' },
                    { id: 'especiales', nombre: 'Especiales', color: 'bg-orange-500' }
                  ].map(item => (
                    <button key={item.id} onClick={() => setTipoResiduo(item.id)}
                      className={`${item.color} text-white p-3 rounded-xl text-sm font-bold transition text-left ${tipoResiduo === item.id ? 'ring-4 ring-green-300 scale-105 shadow-md' : 'opacity-75'}`}>
                      {item.nombre}
                    </button>
                  ))}
                </div>

                <button onClick={handleSolicitarRecojo}
                  className="w-full bg-gradient-to-r from-[#2E7D32] to-[#1B5E20] hover:opacity-95 text-white py-4 rounded-xl font-extrabold text-lg flex items-center justify-center gap-3 shadow-lg transition transform active:scale-[0.99]">
                  <Truck className="w-6 h-6" /> Solicitar Recojo Ahora {perfil.plan_semanal ? '(Plan)' : '(-1 Tícket)'}
                </button>
              </div>

              <div className="bg-white/95 backdrop-blur-sm p-6 rounded-2xl shadow-sm border border-green-100">
                <h3 className="font-bold text-gray-800 mb-4">Historial de tus Recojos</h3>
                <div className="space-y-3">
                  {solicitudes.filter(s => s.comerciante_id === perfil.id).length === 0 ? (
                    <p className="text-xs text-gray-400">Aún no has solicitado recojos hoy.</p>
                  ) : (
                    solicitudes.filter(s => s.comerciante_id === perfil.id).map(sol => (
                      <div key={sol.id} className="flex justify-between items-center p-3 bg-green-50/50 rounded-xl border border-green-100">
                        <div>
                          <p className="font-bold text-sm text-gray-800">Residuo: {sol.residuo}</p>
                          <p className="text-xs text-gray-500">{sol.modalidad} • {new Date(sol.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                        </div>
                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${sol.estado === 'Completado' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>
                          {sol.estado}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="relative overflow-hidden bg-gradient-to-br from-[#1B5E20] to-[#2E7D32] text-white p-6 rounded-2xl shadow-lg">
                <Recycle className="w-24 h-24 text-white/10 absolute -right-4 -bottom-4 rotate-12" />
                <h3 className="font-bold text-lg flex items-center gap-2 relative z-10">
                  <Users className="w-5 h-5 text-green-300" /> ¡Gana S/ 2.00 por cada referido!
                </h3>
                <p className="text-xs text-green-100 mt-2 relative z-10">
                  Comparte tu código con un usuario nuevo. Cuando valide su DNI y active su cuenta, <strong>ganas S/ 2.00 de descuento</strong> en tu próxima compra.
                </p>
                <div className="relative z-10 bg-white/20 backdrop-blur-sm p-3 rounded-xl mt-4 text-center font-mono font-bold tracking-wider text-xl border border-white/20">
                  {perfil.codigo_referido}
                </div>
              </div>
            </div>
          </main>
        )}

        {/* CONTENIDO DE LA PESTAÑA 2: MAPA DE PUNTOS VERDES */}
        {tabCliente === 'mapa' && (
          <main className="relative z-10 max-w-5xl w-full mx-auto p-6 grid md:grid-cols-3 gap-6">
            <div className="md:col-span-2 bg-white/95 backdrop-blur-sm rounded-3xl shadow-sm border border-green-100 p-5 flex flex-col">
              <div className="flex justify-between items-center mb-4">
                <div>
                  <h2 className="font-bold text-lg text-[#1B5E20] flex items-center gap-2">
                    <Navigation className="w-5 h-5 text-[#2E7D32]" /> Mapa del Mercado y Puntos Verdes
                  </h2>
                  <p className="text-xs text-gray-500">Haz clic en un marcador verde para ver horarios y residuos aceptados</p>
                </div>
                <span className="bg-green-100 text-[#1B5E20] text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1">
                  <span className="w-2 h-2 bg-green-600 rounded-full animate-ping"></span> Unidad en ruta
                </span>
              </div>

              {/* Plano Interactivo Estilizado del Mercado */}
              <div className="relative w-full h-80 bg-[#E8F5E9] rounded-2xl border-2 border-green-200 overflow-hidden">
                {/* Cuadrícula de pasadizos */}
                <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'radial-gradient(#2E7D32 1px, transparent 1px)', backgroundSize: '20px 20px' }}></div>
                <div className="absolute top-1/2 left-0 right-0 h-8 bg-white/80 -translate-y-1/2 flex items-center justify-around text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                  <span>Pasadizo A</span>
                  <span>Pasadizo Central</span>
                  <span>Pasadizo D</span>
                </div>
                <div className="absolute left-1/2 top-0 bottom-0 w-8 bg-white/80 -translate-x-1/2 flex flex-col items-center justify-around text-[10px] font-bold text-gray-400 uppercase">
                  <span>N</span>
                  <span>S</span>
                </div>

                {/* Marcadores interactivos de Puntos Verdes */}
                {puntosVerdes.map((punto, index) => (
                  <button
                    key={punto.id}
                    onClick={() => setPuntoSeleccionado(index)}
                    style={{ left: punto.x, top: punto.y }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group transition-transform ${
                      puntoSeleccionado === index ? 'scale-125 z-20' : 'hover:scale-110 z-10'
                    }`}
                  >
                    <div className={`p-2.5 rounded-full shadow-lg border-2 border-white ${
                      puntoSeleccionado === index ? 'bg-[#1B5E20] text-white' : 'bg-[#43A047] text-white'
                    }`}>
                      <Recycle className="w-5 h-5" />
                    </div>
                    <span className="mt-1 bg-white/95 text-[#1B5E20] text-[10px] font-extrabold px-2 py-0.5 rounded-md shadow whitespace-nowrap">
                      {punto.zona}
                    </span>
                  </button>
                ))}

                {/* Icono animado del camión recolector en movimiento */}
                <div className="absolute left-[46%] top-[46%] bg-amber-500 text-white p-2 rounded-full shadow-lg border-2 border-white animate-bounce" title="Recolector BasurApp en turno">
                  <Truck className="w-4 h-4" />
                </div>
              </div>
            </div>

            {/* Tarjeta de detalle del Punto Verde seleccionado */}
            <div className="space-y-4">
              <div className="bg-white/95 backdrop-blur-sm p-6 rounded-3xl shadow-sm border border-green-100">
                <span className="text-xs font-bold uppercase text-green-700 bg-green-100 px-2.5 py-1 rounded-full">
                  Punto Seleccionado
                </span>
                <h3 className="text-lg font-extrabold text-gray-800 mt-3">{puntoActual.nombre}</h3>
                <div className="mt-4 space-y-2.5 text-sm text-gray-600">
                  <p className="flex items-center gap-2"><MapPin className="w-4 h-4 text-[#2E7D32]" /> <strong>Cobertura:</strong> {puntoActual.zona}</p>
                  <p className="flex items-center gap-2"><Clock className="w-4 h-4 text-[#2E7D32]" /> <strong>Horario:</strong> {puntoActual.horario}</p>
                  <p className="flex items-center gap-2"><Leaf className="w-4 h-4 text-[#2E7D32]" /> <strong>Recibe:</strong> {puntoActual.tipos}</p>
                </div>
                <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-800">
                  Estado: {puntoActual.estado}
                </div>
                <button
                  onClick={() => setTabCliente('recojo')}
                  className="mt-5 w-full bg-[#2E7D32] hover:bg-[#1B5E20] text-white py-3 rounded-xl font-bold text-sm transition"
                >
                  Solicitar Recojo en mi Puesto
                </button>
              </div>
            </div>
          </main>
        )}

        {/* CONTENIDO DE LA PESTAÑA 3: CALENDARIO DE RECOJO */}
        {tabCliente === 'calendario' && (
          <main className="relative z-10 max-w-5xl w-full mx-auto p-6">
            <div className="bg-white/95 backdrop-blur-sm rounded-3xl shadow-sm border border-green-100 p-6">
              <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
                <div>
                  <h2 className="font-bold text-xl text-[#1B5E20] flex items-center gap-2">
                    <Calendar className="w-6 h-6 text-[#2E7D32]" /> Calendario Semanal de Recolección
                  </h2>
                  <p className="text-sm text-gray-500 mt-1">
                    Rutas programadas para tu zona (<strong>{perfil.puesto}</strong>). Con tu Plan Semanal tienes todos los turnos incluidos.
                  </p>
                </div>
                <button onClick={() => setTabCliente('recojo')}
                  className="bg-[#2E7D32] hover:bg-[#1B5E20] text-white px-4 py-2.5 rounded-xl text-xs font-bold transition">
                  + Pedir Recojo Extra Ahora
                </button>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {cronogramaSemanal.map((item) => (
                  <div
                    key={item.dia}
                    className={`p-4 rounded-2xl border transition ${
                      item.activo 
                        ? 'bg-gradient-to-b from-white to-green-50/70 border-green-200' 
                        : 'bg-gray-50 border-gray-200 opacity-75'
                    }`}
                  >
                    <div className="flex justify-between items-center mb-3">
                      <span className="font-extrabold text-base text-[#1B5E20]">{item.dia}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        item.activo ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-600'
                      }`}>
                        {item.activo ? 'Ruta Activa' : 'Opcional'}
                      </span>
                    </div>
                    <div className="space-y-2 text-xs">
                      <div className="bg-white p-2.5 rounded-xl border border-green-100">
                        <p className="text-gray-400 font-semibold">Turno Mañana</p>
                        <p className="font-bold text-gray-800 mt-0.5">{item.turnoMañana}</p>
                      </div>
                      <div className="bg-white p-2.5 rounded-xl border border-green-100">
                        <p className="text-gray-400 font-semibold">Turno Tarde</p>
                        <p className="font-bold text-gray-800 mt-0.5">{item.turnoTarde}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </main>
        )}

        {/* Modal de Pago Yape / Plin */}
        {modalPago && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-green-100">
              <h3 className="text-xl font-bold text-gray-800">Comprar Tickets con Yape o Plin</h3>
              <p className="text-sm text-gray-500 mt-1">
                {descuento > 0 
                  ? `¡Descuento aplicado (-S/ ${descuento.toFixed(2)})! Total a pagar: S/ ${precioConDescuento}` 
                  : 'Monto a transferir: S/ 10.00'}
              </p>

              <div className="my-4 p-4 bg-purple-50 border border-purple-200 rounded-2xl text-center">
                <QrCode className="w-20 h-20 mx-auto text-[#742284]" />
                <p className="text-xs font-bold text-[#742284] mt-2">Yape / Plin al: 999-888-777 (BasurApp)</p>
              </div>

              <input type="text" value={numOperacion} onChange={(e) => setNumOperacion(e.target.value)}
                placeholder="Ingresa N° de operación Yape/Plin" className="w-full p-3 border rounded-xl text-sm mb-3" />

              <div className="space-y-2">
                <button onClick={() => handleRecargar('Pack 6 Tickets', 'Yape')}
                  className="w-full bg-[#742284] text-white py-3 rounded-xl font-bold text-sm hover:opacity-95 transition">
                  Confirmar Yape - 6 Tickets (S/ {precioConDescuento})
                </button>
                <button onClick={() => handleRecargar('Tarifa Plana Semanal', 'Plin')}
                  className="w-full bg-[#00BFA5] text-white py-3 rounded-xl font-bold text-sm hover:opacity-95 transition">
                  Confirmar Plin - Plan Semanal (S/ {precioConDescuento})
                </button>
                <button onClick={() => setModalPago(false)} className="w-full text-gray-500 py-2 text-sm hover:underline">Cancelar</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==========================================
  // VISTA 4: PANEL ADMINISTRADOR
  // ==========================================
  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
      <ModalNotificacionEco />
      <header className="bg-gray-900 text-white px-6 py-4 flex justify-between items-center shadow">
        <div className="flex items-center gap-2 font-bold text-xl">
          <ShieldCheck className="w-6 h-6 text-green-400" />
          <span>BasurApp | Panel Administrador</span>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm hidden sm:inline text-gray-300"><strong>{perfil?.nombre}</strong></span>
          <button onClick={cerrarSesion} className="bg-gray-800 hover:bg-gray-700 px-3 py-1.5 rounded-lg text-xs flex items-center gap-1">
            <LogOut className="w-4 h-4" /> Cerrar Sesión
          </button>
        </div>
      </header>

      <main className="max-w-6xl w-full mx-auto p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-2xl shadow-sm border-l-4 border-green-600">
            <p className="text-xs text-gray-500 uppercase font-bold">Recaudación Yape/Plin</p>
            <p className="text-3xl font-extrabold text-gray-800 mt-1">
              S/ {pagos.reduce((acc, p) => acc + parseFloat(p.monto), 0).toFixed(2)}
            </p>
          </div>
          <div className="bg-white p-6 rounded-2xl shadow-sm border-l-4 border-amber-500">
            <p className="text-xs text-gray-500 uppercase font-bold">Solicitudes Activas</p>
            <p className="text-3xl font-extrabold text-gray-800 mt-1">
              {solicitudes.filter(s => s.estado !== 'Completado').length} puestos
            </p>
          </div>
          <div className="bg-white p-6 rounded-2xl shadow-sm border-l-4 border-purple-600">
            <p className="text-xs text-gray-500 uppercase font-bold">Total Recojos Históricos</p>
            <p className="text-3xl font-extrabold text-gray-800 mt-1">{solicitudes.length}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b">
            <h2 className="font-bold text-lg text-gray-800 flex items-center gap-2">
              <Truck className="w-5 h-5 text-green-600" /> Solicitudes de Recojo en Vivo
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-600 uppercase text-xs">
                <tr>
                  <th className="px-6 py-3">Puesto</th>
                  <th className="px-6 py-3">Comerciante</th>
                  <th className="px-6 py-3">Residuo</th>
                  <th className="px-6 py-3">Modalidad</th>
                  <th className="px-6 py-3">Estado</th>
                  <th className="px-6 py-3">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {solicitudes.map(sol => (
                  <tr key={sol.id}>
                    <td className="px-6 py-4 font-bold">{sol.puesto}</td>
                    <td className="px-6 py-4">{sol.cliente_nombre}</td>
                    <td className="px-6 py-4">{sol.residuo}</td>
                    <td className="px-6 py-4">{sol.modalidad}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                        sol.estado === 'Completado' ? 'bg-green-100 text-green-800' :
                        sol.estado === 'En camino' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'
                      }`}>{sol.estado}</span>
                    </td>
                    <td className="px-6 py-4">
                      {sol.estado !== 'Completado' ? (
                        <button onClick={() => avanzarEstadoRecojo(sol.id, sol.estado)}
                          className="bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold">
                          {sol.estado === 'Pendiente' ? 'Enviar Recolector' : 'Completar'}
                        </button>
                      ) : (
                        <span className="text-green-600 font-bold text-xs flex items-center gap-1">
                          <CheckCircle className="w-4 h-4" /> Listo
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b">
            <h2 className="font-bold text-lg text-gray-800 flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-purple-600" /> Pagos Yape / Plin Registrados
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-600 uppercase text-xs">
                <tr>
                  <th className="px-6 py-3">N° Operación</th>
                  <th className="px-6 py-3">Comerciante</th>
                  <th className="px-6 py-3">Concepto</th>
                  <th className="px-6 py-3">Método</th>
                  <th className="px-6 py-3">Monto</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {pagos.map(pago => (
                  <tr key={pago.id}>
                    <td className="px-6 py-4 font-mono text-xs">{pago.codigo_operacion}</td>
                    <td className="px-6 py-4 font-medium">{pago.cliente_nombre}</td>
                    <td className="px-6 py-4">{pago.concepto}</td>
                    <td className="px-6 py-4">{pago.metodo}</td>
                    <td className="px-6 py-4 font-bold text-green-700">S/ {parseFloat(pago.monto).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}