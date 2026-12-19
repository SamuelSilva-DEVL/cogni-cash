export const FINANCIAL_HEALTH_VERSION = "1.1"
export const FINANCIAL_HEALTH_CURRENCY = "BRL"
export const FINANCIAL_HEALTH_TIMEZONE = "America/Sao_Paulo"

export const DIMENSION_WEIGHT = {
  SAVINGS: 0.35,
  COMMITMENT: 0.25,
  LIMITS: 0.2,
  GOALS: 0.2,
} as const

export const DIMENSION_LABEL = {
  SAVINGS: "Saldo do mês",
  COMMITMENT: "Comprometimento",
  LIMITS: "Limites",
  GOALS: "Metas",
} as const

/** Nota cheia de poupança quando a taxa atinge este valor. */
export const SAVINGS_RATE_TARGET = 0.2

/** Abaixo disso o insight LOW_SAVINGS_RATE dispara. */
export const LOW_SAVINGS_RATE = 0.1

/** Comprometimento até este ponto vale nota 100. */
export const COMMITMENT_HEALTHY_MAX = 0.5

/** Comprometimento a partir deste ponto vale nota 0. */
export const COMMITMENT_CRITICAL_MIN = 0.9

/** Parcelas até este ponto da renda do mês ficam saudáveis. */
export const INSTALLMENT_HEALTHY_MAX = 0.15

/** Parcelas acima deste ponto da renda do mês ficam críticas. */
export const INSTALLMENT_CRITICAL_MIN = 0.3

/** Uso do limite a partir deste ponto gera aviso. */
export const LIMIT_WARNING_RATIO = 0.8

export const SCORE_HEALTHY = 80
export const SCORE_STABLE = 60
export const SCORE_ATTENTION = 40
