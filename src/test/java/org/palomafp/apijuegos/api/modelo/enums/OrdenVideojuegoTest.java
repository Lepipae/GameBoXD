package org.palomafp.apijuegos.api.modelo.enums;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class OrdenVideojuegoTest {

    @Test
    void valoresPorDefectoYParseo() {
        assertEquals(OrdenVideojuego.RELEVANCIA, OrdenVideojuego.desde(null));
        assertEquals(OrdenVideojuego.RELEVANCIA, OrdenVideojuego.desde("   "));
        assertEquals(OrdenVideojuego.ALFABETICO, OrdenVideojuego.desde("alfabetico"));
        assertEquals(OrdenVideojuego.ALFABETICO, OrdenVideojuego.desde(" ALFABETICO "));
        assertEquals(OrdenVideojuego.FECHA_SALIDA, OrdenVideojuego.desde("fecha-salida"));
        assertEquals("fecha-salida", OrdenVideojuego.FECHA_SALIDA.getValor());
    }

    @Test
    void rechazaOrdenDesconocido() {
        assertThrows(IllegalArgumentException.class, () -> OrdenVideojuego.desde("antiguedad"));
    }
}
