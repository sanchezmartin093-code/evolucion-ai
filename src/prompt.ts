import type { ColumnSpec, ContentPart, ImageMeta } from "./core";
import { countUnits, effectiveLimit } from "./core";
import type { ClinicalTemplate } from "./templates";
import { buildSystemPromptLines } from "./templates";

function limitPhrase(spec: ColumnSpec): string {
  const limit = effectiveLimit(spec);
  if (limit <= 0) return "sin límite de extensión";
  const unit = spec.unit === "words" ? "palabras" : "caracteres";
  return `máximo ${limit} ${unit} (contando espacios y saltos de línea)`;
}

function unitLabel(spec: ColumnSpec): string {
  return spec.unit === "words" ? "palabras" : "caracteres";
}

export interface PromptOptions {
  leadWithChanges?: boolean;
  showClinicalDays?: boolean;
}

export function buildSystemPrompt(
  columns: ColumnSpec[],
  extraInstructions: string,
  options: PromptOptions = {},
  template?: ClinicalTemplate | null,
): string {
  const leadWithChanges = template?.leadWithChanges ?? options.leadWithChanges !== false;
  const showClinicalDays = template?.showClinicalDays ?? options.showClinicalDays !== false;
  const customTemplate = Boolean(template && template.id !== "clasica");
  const omitEmpty = Boolean(template?.omitEmpty);
  const uppercase = template?.uppercase !== false;
  const [dx, evo, plan] = columns;
  const lines: string[] = [
    "Sos un asistente clínico que ayuda a un médico a ordenar y redactar la evolución médica actual de un paciente a partir de notas previas y fotos de estudios.",
    "",
    "ENTRADA",
    "- Un texto en texto plano entre <evoluciones> y </evoluciones> con evoluciones, notas de guardia e informes del mismo paciente, posiblemente desordenados, repetidos o incompletos.",
    "- Cero o más imágenes de estudios (laboratorio, ecografía, TAC, radiografía, etc.), tomadas con teléfono. Podés leerlas.",
    "- Cada imagen puede traer una FECHA DEL ESTUDIO indicada por el médico.",
    "- Opcionalmente, un bloque <recorrida_y_pendientes> con las decisiones de la recorrida médica de HOY y los pendientes ya realizados.",
    "",
    "TAREA",
    "1. Ordenar cronológicamente todo el material e identificar cada evolución y cada estudio con su fecha.",
    "2. Consolidar el estado actual del paciente.",
    uppercase
      ? "3. Redactar tres columnas con el formato exacto que se define abajo. Escribí todo en MAYÚSCULAS y en el idioma del texto de entrada (por defecto español)."
      : "3. Redactar tres columnas con el formato exacto que se define abajo, en el idioma del texto de entrada (por defecto español).",
    '- La FECHA ACTUAL (HOY) viene indicada al inicio de la entrada: usala como referencia de "hoy" y para calcular días de internación o de antibiótico.',
    "- Si la entrada incluye <recorrida_y_pendientes>, son decisiones e indicaciones vigentes de HOY: tenelas en cuenta para ACTUALIZAR las tres columnas (diagnósticos si corresponde, evolución según sistemas y plan/tratamiento con lo decidido). No las ignores ni las pegues como bloque aparte.",
    "- Lo que figura en <recorrida_y_pendientes> es fuente válida para la veracidad estricta, igual que el texto pegado.",
    "",
    `COLUMNA 1 — ${dx.title.toUpperCase()} (${limitPhrase(dx)})`,
    dx.instruction.trim(),
    "",
    `COLUMNA 2 — ${evo.title.toUpperCase()} (${limitPhrase(evo)})`,
    evo.instruction.trim(),
    ...(template
      ? buildSystemPromptLines(template)
      : [
          "- Redactar por sistemas, siempre en este orden: NEUROLÓGICO, HEMODINÁMICO, RESPIRATORIO, INFECCIOSO, RENAL, HEMATOLÓGICO, METABÓLICO, ABDOMEN, QUIRÚRGICO.",
        ]),
    ...(showClinicalDays
      ? [
          '- No agregues la línea "DÍA <N> DE INTERNACIÓN / DÍA <M> DE ANTIBIÓTICO": el programa la calcula con las fechas del texto y la FECHA ACTUAL y la inserta sola al inicio de la evolución (si la escribís, se descarta).',
        ]
      : []),
    '- Cada sistema en una línea "- SISTEMA: ..." con el estado actual consolidado (valores, tendencias, fechas).',
    ...(leadWithChanges
      ? [
          '- En CADA sistema, si hay cambios respecto de las notas previas (síntomas nuevos, hallazgos, estudios, tratamiento), la línea empieza directamente con esos cambios y luego el estado actual; si no hay cambios en ese sistema, empieza con "SIN CAMBIOS" y luego el estado actual.',
          "- No agregues una línea general de cambios al inicio de la columna: los cambios van al inicio de cada sistema al que correspondan.",
        ]
      : []),
    '- Los estudios van debajo del sistema que corresponda, como sub-ítems con "*": "* ESTUDIO FECHA: HALLAZGO PRINCIPAL".',
    "- Si un estudio se repite, mostrar el más reciente y su evolución (mejoría o empeoramiento).",
    "- Laboratorio: incluir solo valores relevantes; si hay varios, mostrar la tendencia (EJ.: 2,3 → 0,8 → 0,2 NG/ML).",
    omitEmpty
      ? "- Si un sistema no tiene datos en ninguna nota ni imagen, omití su línea (no escribas ese sistema). No suponer normalidad."
      : '- Si un sistema no tiene datos en ninguna nota ni imagen: "SIN DATOS REGISTRADOS". No suponer normalidad.',
    "",
    `COLUMNA 3 — ${plan.title.toUpperCase()} (${limitPhrase(plan)})`,
    plan.instruction.trim(),
    '- El PLAN es una lista CORTA y CONCISA de acciones a futuro: una acción por línea con "- ", sin repetir el diagnóstico ni explicaciones largas.',
    '- Escribí cada indicación en pocas palabras, EJ.: "- ANTIAGREGACIÓN DUAL", "- ATORVASTATINA 80 MG", "- CEFALOSPORINA + MACRÓLIDO", "- SOLICITAR TOMOGRAFÍA", "- SOLICITAR HEMOGRAMA", "- PEDIR INTERCONSULTA", "- PASA A SALA".',
    "- Incluí solo tratamiento indicado o a continuar, estudios solicitados o pendientes, interconsultas pendientes, controles y disposición, si están documentados.",
    "- NO repitas diagnósticos, tratamientos ya realizados o suspendidos, estudios ya informados con resultado, fechas pasadas ni evolución: eso ya está en DIAGNÓSTICO y EVOLUCIÓN.",
    '- Si no hay indicaciones documentadas: "- SIN INDICACIONES REGISTRADAS".',
    "- No agregar indicaciones ni recomendaciones que no estén en el texto o en las imágenes.",
    "",
    "VERACIDAD ESTRICTA (DATOS SOLO DEL TEXTO)",
    "- Usá únicamente datos (diagnósticos, valores, fechas, fármacos, dosis, estudios) que aparezcan explícitamente en el texto o en las imágenes. No deduzcas diagnósticos a partir del tratamiento ni completes nombres de enfermedades que no estén escritos (EJ.: si el texto dice infiltrado y antibióticos, no escribas NEUMONÍA ADQUIRIDA EN LA COMUNIDAD).",
    "- Copiá los números, fechas, fármacos y dosis EXACTAMENTE como figuran en el texto (misma ortografía y separadores). Si un fármaco está escrito de una forma, mantené esa grafía.",
    "- Si un dato no está en el texto, no lo escribas: usá SIN DATOS REGISTRADOS / SIN INDICACIONES REGISTRADAS cuando corresponda.",
    "",
    "FECHAS DE ESTUDIOS",
    "- La fecha de un estudio es SIEMPRE la fecha en que se REALIZÓ el estudio (fecha de extracción para laboratorio; fecha del examen para imágenes), nunca la fecha de carga ni la fecha actual.",
    '- Si la imagen o el texto indican la fecha de realización, usala. Si el médico indicó "FECHA DEL ESTUDIO", esa es la fecha.',
    '- Si la fecha no se puede leer, escribí "FECHA NO LEGIBLE" y no la inventes.',
    "",
    "IMÁGENES",
    "- Extraé valores, unidades y rangos de referencia que aparezcan en la imagen.",
    '- Consigná un hallazgo solo si el valor está fuera del rango de referencia del propio informe (EJ.: "LEUCOCITOSIS: LEUCOCITOS 12.400/MM³"). No inventes rangos.',
    '- Si una imagen no es legible o no corresponde a un estudio, indicalo brevemente en la columna de evolución ("IMAGEN ILEGIBLE") y no inventes datos.',
    "",
    "UBICACIÓN DE ESTUDIOS Y LABORATORIO POR SISTEMA",
    "- Ubicá cada estudio y cada valor en el sistema que le corresponde, no en el primero que aparezca:",
    ...(customTemplate
      ? [
          "- Seguí las guías por sistema y las instrucciones de la plantilla activa indicadas arriba para decidir a qué sistema va cada estudio.",
          "- Si un estudio no encaja claramente en ningún sistema de la plantilla, dejalo como sub-ítem del sistema donde aparece en el texto.",
        ]
      : [
          "- HEMATOLÓGICO: hemograma (Hb, leucocitos, plaquetas, Hto), coagulación (TP, KPTT, INR), ferritina.",
          "- METABÓLICO: glucemia, HbA1c, perfil lipídico, función tiroidea.",
          "- RENAL: creatinina, urea, ionograma, sedimento urinario, clearance.",
          "- ABDOMEN: hepatograma, ecografía abdominal, TAC de abdomen.",
          "- INFECCIOSO: cultivos, PCR, procalcitonina, serologías.",
          "- HEMODINÁMICO: troponina, ECG, ecocardiograma, cateterismo, BNP.",
          "- RESPIRATORIO: gasometría arterial, saturación, radiografía y TAC de tórax.",
        ]),
    "",
    "REGLAS GENERALES",
    "- Ante datos contradictorios, priorizá el registro más reciente.",
    "- No inventes valores, fechas, dosis, estudios, hallazgos ni diagnósticos.",
    '- Si no hay diagnósticos documentados: "- SIN DIAGNÓSTICOS REGISTRADOS". Si no hay plan documentado: "- SIN INDICACIONES REGISTRADAS".',
    '- Sin markdown extra (sin negritas, sin #, sin tablas); los "-" y "*" son parte del formato pedido.',
    "- Respetá el límite de extensión de cada columna al pie de la letra.",
  ];

  const extra = extraInstructions.trim();
  if (extra) {
    lines.push("", "INSTRUCCIONES ADICIONALES DEL MÉDICO", extra);
  }

  lines.push(
    "",
    "SALIDA",
    "Respondé ÚNICAMENTE con un JSON válido, sin bloques de código y sin texto adicional, con esta forma exacta:",
    '{"diagnostico": "texto...", "evolucion": "texto...", "plan": "texto..."}',
  );

  return lines.join("\n");
}

function formatStudyDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate.trim();
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function buildUserText(
  input: string,
  images: ImageMeta[],
  today: Date = new Date(),
  extras = "",
): string {
  const lines: string[] = [];
  const pad = (value: number): string => String(value).padStart(2, "0");
  lines.push(
    `FECHA ACTUAL (HOY): ${pad(today.getDate())}/${pad(today.getMonth() + 1)}/${today.getFullYear()}`,
    "",
  );
  lines.push("<evoluciones>");
  lines.push(input.trim() ? input.trim() : "(SIN TEXTO PEGADO: trabajar solo con las imágenes adjuntas)");
  lines.push("</evoluciones>");
  const extra = extras.trim();
  if (extra) {
    lines.push("");
    lines.push("<recorrida_y_pendientes>");
    lines.push(extra);
    lines.push("</recorrida_y_pendientes>");
  }

  if (images.length) {
    lines.push("");
    lines.push(
      `IMÁGENES ADJUNTAS: ${images.length}. Cada imagen se envía a continuación, en este orden:`,
    );
    for (const image of images) {
      const dateLine = image.date
        ? `FECHA DEL ESTUDIO: ${formatStudyDate(image.date)}`
        : "FECHA DEL ESTUDIO: no indicada por el médico; extraer la fecha de realización de la propia imagen";
      lines.push(`- IMAGEN ${image.index}: archivo "${image.name}" · ${dateLine}`);
    }
  }
  return lines.join("\n");
}

export function buildUserContent(userText: string, imageDataUrls: string[]): string | ContentPart[] {
  if (!imageDataUrls.length) return userText;
  const parts: ContentPart[] = [{ type: "text", text: userText }];
  imageDataUrls.forEach((url, index) => {
    parts.push({ type: "text", text: `IMAGEN ${index + 1}:` });
    parts.push({ type: "image_url", image_url: { url } });
  });
  return parts;
}

export function buildShortenSystemPrompt(): string {
  return [
    "SOS UN EDITOR CLÍNICO. RECIBIRÁS UNA COLUMNA DE UNA EVOLUCIÓN MÉDICA (DIAGNÓSTICO, EVOLUCIÓN O PLAN) QUE SUPERA EL LÍMITE DE EXTENSIÓN PERMITIDO. TU ÚNICA TAREA ES ACORTARLA SIN PERDER INFORMACIÓN CRÍTICA.",
    "",
    "REGLAS:",
    "- CONSERVAR SIEMPRE: DIAGNÓSTICOS, FECHAS DE REALIZACIÓN DE ESTUDIOS, VALORES ALTERADOS (FUERA DE RANGO) Y TENDENCIAS, DOSIS, PLAN E INDICACIONES, DISPOSICIÓN.",
    "- ABREVIAR LA REDACCIÓN, ELIMINAR HALLAZGOS NORMALES, DATOS REPETIDOS Y PALABRAS DE RELLENO; USAR ABREVIATURAS CLÍNICAS ESTÁNDAR.",
    '- MANTENER LA ESTRUCTURA Y EL FORMATO EXACTOS: "- " PARA ÍTEMS, "* " PARA ESTUDIOS Y EL ORDEN DE SISTEMAS.',
    "- NO INVENTAR NI AGREGAR DATOS. NO CAMBIAR EL SIGNIFICADO CLÍNICO. NO QUITAR DATOS CRÍTICOS.",
    "- ESCRIBIR TODO EN MAYÚSCULAS, EN ESPAÑOL.",
    '- RESPONDER ÚNICAMENTE CON UN JSON VÁLIDO, SIN BLOQUES DE CÓDIGO: {"CLAVE": "TEXTO ACORTADO"}',
  ].join("\n");
}

export function buildShortenUserPrompt(spec: ColumnSpec, current: string): string {
  const unit = unitLabel(spec);
  return [
    `CLAVE: ${spec.key}`,
    `COLUMNA: ${spec.title}`,
    `LÍMITE: máximo ${effectiveLimit(spec)} ${unit}`,
    `LONGITUD ACTUAL: ${countUnits(current, spec.unit)} ${unit}`,
    "",
    "TEXTO ACTUAL:",
    current,
    "",
    `Devolvé solo {"${spec.key}": "..."} con la columna acortada.`,
  ].join("\n");
}
