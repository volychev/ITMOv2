export interface AuditFormValues {
  target: string;
  yamlContent: string;
}

export interface AuditFormErrors {
  target?: string;
  yamlContent?: string;
}

/**
 * Клиентская валидация входа по правилам rubrica (Фича A):
 * дешёвые проверки до отправки сетевого запроса.
 */
export function validateAuditForm(values: AuditFormValues): AuditFormErrors {
  const errors: AuditFormErrors = {};
  const trimmedTarget = values.target.trim();

  if (!trimmedTarget) {
    errors.target = 'Укажите путь к папке сдачи';
  } else if (/\s/.test(trimmedTarget)) {
    errors.target = 'Путь не должен содержать пробелы (требование rubrica Фича A)';
  } else if (trimmedTarget === '/' || trimmedTarget === '..') {
    errors.target = 'Нельзя аудировать корень файловой системы или родительскую папку ".."';
  } else if (trimmedTarget.length > 180) {
    errors.target = 'Путь слишком длинный (максимум 180 символов)';
  }

  const trimmedYaml = values.yamlContent.trim();
  if (!trimmedYaml) {
    errors.yamlContent = 'YAML-рубрика обязательна для заполнения';
  } else if (!/^\s*rules\s*:/m.test(trimmedYaml)) {
    errors.yamlContent = 'YAML-рубрика должна содержать секцию "rules:"';
  } else if (!/^\s*id\s*:/m.test(trimmedYaml)) {
    errors.yamlContent = 'YAML-рубрика должна содержать поле "id:"';
  }

  return errors;
}

export function hasFormErrors(errors: AuditFormErrors): boolean {
  return Boolean(errors.target || errors.yamlContent);
}
