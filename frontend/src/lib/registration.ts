const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_MIN = 2;
const NAME_MAX = 100;
const PASSWORD_MIN = 8;

export type SignupFields = {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
};

export type SignupFieldErrors = Partial<Record<keyof SignupFields, string>>;

export function validateName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) {
    return "Name is required";
  }
  if (trimmed.length < NAME_MIN || trimmed.length > NAME_MAX) {
    return `Name must be between ${NAME_MIN} and ${NAME_MAX} characters`;
  }
  return null;
}

export function validateEmail(email: string): string | null {
  const normalized = email.trim().toLowerCase();
  if (!normalized) {
    return "Email is required";
  }
  if (!EMAIL_PATTERN.test(normalized)) {
    return "Email must be a valid email address";
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) {
    return "Password is required";
  }
  if (password.length < PASSWORD_MIN) {
    return `Password must be at least ${PASSWORD_MIN} characters`;
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return "Password must include a letter and a number";
  }
  return null;
}

export function validateConfirmPassword(password: string, confirmPassword: string): string | null {
  if (!confirmPassword) {
    return "Confirm your password";
  }
  if (confirmPassword !== password) {
    return "Passwords do not match";
  }
  return null;
}

export function validateSignup(fields: SignupFields): SignupFieldErrors {
  const errors: SignupFieldErrors = {};
  const nameError = validateName(fields.name);
  const emailError = validateEmail(fields.email);
  const passwordError = validatePassword(fields.password);
  const confirmError = validateConfirmPassword(fields.password, fields.confirmPassword);

  if (nameError) {
    errors.name = nameError;
  }
  if (emailError) {
    errors.email = emailError;
  }
  if (passwordError) {
    errors.password = passwordError;
  }
  if (confirmError) {
    errors.confirmPassword = confirmError;
  }
  return errors;
}
