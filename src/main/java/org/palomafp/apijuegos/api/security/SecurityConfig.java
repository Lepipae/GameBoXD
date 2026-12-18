package org.palomafp.apijuegos.api.security;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

/**
 * Clase principal de configuración para Spring Security.
 * Aquí decidimos qué rutas son públicas, qué rutas requieren estar logeados,
 * el sistema de encriptación de contraseñas y cómo manejar la autenticación (stateless/sin sesión).
 * @author Andrés López
 */
@Configuration
@EnableWebSecurity
// Imprescindible: sin esta anotacion los @PreAuthorize de los controladores se
// ignoran silenciosamente y la autorizacion por rol no se aplica.
@EnableMethodSecurity
public class SecurityConfig {

    private final JwtRequestFilter jwtRequestFilter;

    /**
     * Inyección por constructor: el filtro queda {@code final}.
     *
     * @param jwtRequestFilter Filtro que valida el token JWT de cada petición.
     */
    public SecurityConfig(JwtRequestFilter jwtRequestFilter) {
        this.jwtRequestFilter = jwtRequestFilter;
    }

    /**
     * Define el tipo de encriptación a usar para las contraseñas (BCrypt).
     * @return Bean de PasswordEncoder para inyectar en otras partes.
     */
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    /**
     * Define el AuthenticationManager, que es la interfaz central de Spring para autenticar usuarios.
     */
    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration authenticationConfiguration) throws Exception {
        return authenticationConfiguration.getAuthenticationManager();
    }

    /**
     * Configuración central de las reglas de seguridad.
     * @param http Objeto HttpSecurity para configurar la seguridad a nivel web.
     * @return Cadena de filtros de seguridad.
     */
    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        // Habilitamos CORS y deshabilitamos CSRF porque nuestra API es Stateless usando JWT
        http.cors(Customizer.withDefaults())
                .csrf(csrf -> csrf.disable())
                .headers(headers -> headers
                        .frameOptions(frame -> frame.deny())
                        .contentTypeOptions(Customizer.withDefaults())
                        .httpStrictTransportSecurity(hsts -> hsts
                                .includeSubDomains(true)
                                .maxAgeInSeconds(31536000))
                        .contentSecurityPolicy(csp -> csp.policyDirectives(
                                "default-src 'self'; img-src 'self' https:; script-src 'self'; style-src 'self'; frame-ancestors 'none';"))
                        .referrerPolicy(ref -> ref.policy(
                                org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN))
                )
                // Sin esto, Spring responde 403 a las peticiones sin token, cuando lo
                // correcto es 401: el cliente debe distinguir entre "no has iniciado
                // sesion" (401) y "has iniciado sesion pero no tienes permiso" (403).
                .exceptionHandling(excepciones -> excepciones
                        .authenticationEntryPoint((peticion, respuesta, error) ->
                                respuesta.sendError(HttpServletResponse.SC_UNAUTHORIZED))
                        .accessDeniedHandler((peticion, respuesta, error) ->
                                respuesta.sendError(HttpServletResponse.SC_FORBIDDEN))
                )
                // Configuramos las reglas de autorización por rutas
                .authorizeHttpRequests(auth -> auth
                        // ---------------------------------------------------------
                        // PÚBLICAS: solo lectura del catálogo y el registro/login
                        // ---------------------------------------------------------
                        // El preflight de CORS debe pasar siempre: el frontend vive en
                        // otro dominio (GitHub Pages) y lo dispara en cada POST/DELETE.
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        // Sonda de disponibilidad para monitores externos (cron-job.org y
                        // similares) y para mantener despierta la instancia de Render. Es
                        // pública a propósito: un ping con token dejaría de servir en cuanto
                        // caducase, y no revela nada (ni datos ni estado de la base de datos).
                        // HEAD incluido porque los monitores de uptime suelen usar HEAD y el
                        // matcher por método no lo cubre con GET.
                        .requestMatchers(HttpMethod.GET, "/api/ping", "/api/ping/").permitAll()
                        .requestMatchers(HttpMethod.HEAD, "/api/ping", "/api/ping/").permitAll()
                        // Rutas públicas que nos pidió el usuario: Login y Registro
                        .requestMatchers(HttpMethod.POST, "/api/auth/login").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/usuarios").permitAll()
                        // Rutas públicas solicitadas: GET de Videojuegos y Desarrolladoras
                        .requestMatchers(HttpMethod.GET, "/api/videojuegos", "/api/videojuegos/**").permitAll()
                        // Metrica publica de visualizaciones: la ficha es publica y el
                        // POST solo incrementa el contador del juego indicado.
                        .requestMatchers(HttpMethod.POST, "/api/videojuegos/*/visualizaciones").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/desarrolladoras", "/api/desarrolladoras/**").permitAll()
                        // Ficha de un juego: necesita saber quantas listas lo incluyen
                        .requestMatchers(HttpMethod.GET, "/api/lista/juego/**").permitAll()
                        // Ficha agregada (juego + estudio + reseñas): solo lectura pública.
                        .requestMatchers(HttpMethod.GET, "/api/ficha/**").permitAll()
                        // Reseñas públicas con URL propia (/resena/:id) y su índice
                        // para el prerender de tarjetas Open Graph.
                        .requestMatchers(HttpMethod.GET, "/api/resenas", "/api/resenas/**").permitAll()
                        // Índice público de listas compartibles para el prerender.
                        .requestMatchers(HttpMethod.GET, "/api/compartir/listas").permitAll()
                        // Portadas redimensionadas: las imágenes del catálogo son públicas.
                        // El servicio limita las URLs al CDN de SteamGridDB (sin SSRF).
                        .requestMatchers(HttpMethod.GET, "/api/imagenes").permitAll()
                        // Perfiles públicos de usuario por id, por nombre o con su
                        // colección completa. Ya no exponen credenciales (contrasenia
                        // es WRITE_ONLY), asi que un visitante anonimo puede ver quien
                        // ha escrito una reseña y explorar su perfil.
                        // OJO: se listan a proposito, sin "/**", para no abrir
                        // GET /api/usuarios (listado completo), que exige administrador.
                        .requestMatchers(HttpMethod.GET, "/api/usuarios/*", "/api/usuarios/nombre/*",
                                "/api/usuarios/perfil/*").permitAll()
                        // Para acceder a Swagger/OpenAPI si es necesario que estén públicas
                        .requestMatchers("/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html").hasRole("administrador")
                        // Sonda de salud de Render. Sin esto devuelve 401, el servicio
                        // nunca llega a "healthy" y el despliegue se queda colgado.
                        // Es seguro: el actuator solo expone /actuator/health, y no dice
                        // nada del estado de la base de datos ni de ningún usuario.
                        .requestMatchers("/actuator/health", "/actuator/health/**").permitAll()
                        .requestMatchers("/actuator/**").hasRole("administrador")
                        // ---------------------------------------------------------
                        // TODO LO DEMÁS REQUIERE TOKEN
                        // ---------------------------------------------------------
                        // Incluye toda la gestión de listas. Las escrituras del
                        // catálogo (POST/PUT de juegos y POST de desarrolladoras),
                        // los borrados y la administración se restringen además con
                        // @PreAuthorize("hasRole('administrador')") en cada método
                        // (@EnableMethodSecurity).
                        .anyRequest().authenticated()
                )
                // Indicamos que queremos manejar sesiones de forma Stateless (Sin Guardar Sesión en el servidor)
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.STATELESS)
                );

        // Añadimos nuestro filtro JWT justo antes del filtro de usuario/contraseña estándar de Spring
        // De esta forma interceptamos el JWT y validamos al usuario antes de comprobar contraseñas.
        http.addFilterBefore(jwtRequestFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}
