export const setAuthToken = (token) => localStorage.setItem('garidekho_token', token);
export const getAuthToken = () => localStorage.getItem('garidekho_token');
export const removeAuthToken = () => localStorage.removeItem('garidekho_token');