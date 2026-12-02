import { jsPDF } from 'jspdf';
import { integer, number } from './data.js';
import { periodText, summaryLines } from './report.js';
import { objectives } from './profile.js';

const green = [47, 95, 28];
const gold = [242, 183, 5];
const ink = [30, 38, 22];
const muted = [91, 97, 72];
const rule = [227, 223, 198];

// The built-in PDF fonts cover Portuguese but not every symbol.
const safe = (text) => String(text).replace(/→/g, '->').replace(/[^\u0000-ÿ•—–…×]/g, '');

export function reportPdf(report, name) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const page = { width: 210, height: 297, margin: 16 };
  const right = page.width - page.margin;
  let y = 0;

  const ensure = (space) => {
    if (y + space <= page.height - 18) return;
    doc.addPage();
    y = 18;
  };
  const heading = (text) => {
    ensure(14);
    y += 4;
    doc.setFont('helvetica', 'bold').setFontSize(12).setTextColor(...green).text(safe(text), page.margin, y);
    y += 2;
    doc.setDrawColor(...gold).setLineWidth(0.6).line(page.margin, y, page.margin + 18, y);
    y += 6;
  };

  doc.setFillColor(...green).rect(0, 0, page.width, 34, 'F');
  doc.setFillColor(...gold).rect(0, 34, page.width, 1.2, 'F');
  doc.setTextColor(255, 253, 244).setFont('helvetica', 'bold').setFontSize(20).text('grama.', page.margin, 15);
  doc.setFont('helvetica', 'normal').setFontSize(11).text(safe('Relatório alimentar para acompanhamento nutricional'), page.margin, 23);
  doc.setFontSize(10).text(safe(periodText(report)), right, 15, { align: 'right' });
  if (name) doc.setFont('helvetica', 'bold').text(safe(name), right, 23, { align: 'right' });
  y = 44;

  const profile = report.profile;
  const facts = [];
  const objective = objectives.find((item) => item.id === profile?.objective);
  if (objective) facts.push(`Objetivo: ${objective.label}`);
  if (profile?.age) facts.push(`${profile.age} anos`);
  if (profile?.heightCm) facts.push(`${profile.heightCm} cm`);
  facts.push(`Referência de energia: ${integer.format(report.goal.kcal)} kcal/dia`);
  if (report.goal.protein) facts.push(`Meta de proteína: ${integer.format(report.goal.protein)} g/dia`);
  doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(...muted);
  for (const line of doc.splitTextToSize(safe(facts.join('  ·  ')), right - page.margin)) {
    doc.text(line, page.margin, y);
    y += 4.6;
  }

  heading('Resumo do período');
  for (const [label, value] of summaryLines(report)) {
    const lines = doc.splitTextToSize(safe(value), right - page.margin - 58);
    ensure(lines.length * 4.8 + 2);
    doc.setFont('helvetica', 'bold').setFontSize(9.5).setTextColor(...ink).text(safe(label), page.margin, y);
    doc.setFont('helvetica', 'normal').text(lines, page.margin + 58, y);
    y += lines.length * 4.8 + 1.6;
  }

  heading('Dia a dia');
  const columns = [['Dia', 0, 'left'], ['Energia', 52, 'right'], ['Prot.', 70, 'right'], ['Carb.', 88, 'right'], ['Gord.', 106, 'right'], ['Água', 126, 'right'], ['Treino', 150, 'right'], ['Peso', 178, 'right']];
  const header = () => {
    doc.setFont('helvetica', 'bold').setFontSize(8.5).setTextColor(...muted);
    for (const [label, x, align] of columns) doc.text(label, page.margin + x, y, { align });
    y += 2;
    doc.setDrawColor(...rule).setLineWidth(0.3).line(page.margin, y, right, y);
    y += 4.5;
  };
  header();
  report.rows.forEach((row, index) => {
    if (y > page.height - 24) {
      doc.addPage();
      y = 18;
      header();
    }
    if (index % 2) doc.setFillColor(249, 246, 234).rect(page.margin - 1, y - 3.6, right - page.margin + 2, 5.4, 'F');
    const cells = [
      row.label, row.logged ? integer.format(row.kcal) : '—', row.logged ? integer.format(row.protein) : '', row.logged ? integer.format(row.carbs) : '',
      row.logged ? integer.format(row.fat) : '', row.waterMl ? `${number.format(row.waterMl / 1000)} L` : '', row.exercise.minutes ? `${integer.format(row.exercise.minutes)} min` : '',
      row.weight ? `${number.format(row.weight)} kg` : '',
    ];
    doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...(row.logged ? ink : muted));
    cells.forEach((cell, column) => doc.text(safe(cell) + (column === 0 && row.partial ? ' *' : ''), page.margin + columns[column][1], y, { align: columns[column][2] }));
    y += 5.4;
  });
  doc.setFontSize(8).setTextColor(...muted).text(safe('Energia em kcal; proteína, carboidrato e gordura em gramas.' + (report.partialDays ? ' * Dia com alimentos sem todos os valores.' : '')), page.margin, y + 1);
  y += 6;

  if (report.topFoods.length) {
    heading('Alimentos mais frequentes');
    doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(...ink);
    const text = report.topFoods.map((item) => `${item.name} (${item.times}×, ${integer.format(item.grams)} g no total)`).join('  ·  ');
    const lines = doc.splitTextToSize(safe(text), right - page.margin);
    ensure(lines.length * 4.8);
    doc.text(lines, page.margin, y);
    y += lines.length * 4.8;
  }

  const pages = doc.getNumberOfPages();
  const generated = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date());
  for (let index = 1; index <= pages; index += 1) {
    doc.setPage(index);
    doc.setDrawColor(...rule).setLineWidth(0.3).line(page.margin, page.height - 13, right, page.height - 13);
    doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...muted);
    doc.text(doc.splitTextToSize(safe(`Gerado pelo GRAMA em ${generated}. Valores estimados pela TACO, IBGE e rótulos (Open Food Facts); não substituem a avaliação profissional.`), right - page.margin - 14), page.margin, page.height - 8.5);
    doc.text(`${index}/${pages}`, right, page.height - 8.5, { align: 'right' });
  }
  return doc.output('blob');
}
