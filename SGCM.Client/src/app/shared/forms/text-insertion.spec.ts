import { insertAtCursor } from './text-insertion';

describe('insertAtCursor', () => {
  it('inserta en la posición del cursor y deja el cursor justo después', () => {
    expect(insertAtCursor('Hola , gracias', 5, 5, '{PatientName}')).toEqual({ value: 'Hola {PatientName}, gracias', caret: 18 });
  });

  it('reemplaza lo que esté seleccionado', () => {
    expect(insertAtCursor('Hola NOMBRE.', 5, 11, '{PatientName}')).toEqual({ value: 'Hola {PatientName}.', caret: 18 });
  });

  it('sin cursor lo agrega al final', () => {
    expect(insertAtCursor('Hola ', null, null, '{PatientName}')).toEqual({ value: 'Hola {PatientName}', caret: 18 });
  });

  it('en un campo vacío lo deja como único texto', () => {
    expect(insertAtCursor('', 0, 0, '{StartTime}')).toEqual({ value: '{StartTime}', caret: 11 });
  });

  it('una posición fuera del texto se limita a sus extremos', () => {
    expect(insertAtCursor('abc', 99, 120, 'X')).toEqual({ value: 'abcX', caret: 4 });
    expect(insertAtCursor('abc', -5, 0, 'X')).toEqual({ value: 'Xabc', caret: 1 });
  });

  it('un fin de selección anterior al inicio se trata como cursor sin selección', () => {
    expect(insertAtCursor('abcdef', 4, 2, 'X')).toEqual({ value: 'abcdXef', caret: 5 });
  });
});
