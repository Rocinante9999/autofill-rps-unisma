const express = require('express');
const puppeteer = require('puppeteer');
const fs = require('fs').promises;
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;

app.use(express.urlencoded({ extended: true }));

const imageToBase64 = async (filePath) => {
    try {
        const imageBuffer = await fs.readFile(filePath);
        return `data:image/png;base64,${imageBuffer.toString('base64')}`;
    } catch (error) {
        console.error("Gagal membaca file logo:", error);
        return '';
    }
};

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'input-form.html'));
});

app.post('/generate-pdf', async (req, res) => {
    try {
        const data = req.body;

        let html = await fs.readFile('template-rps.html', 'utf-8');
        const css = await fs.readFile('style.css', 'utf-8');
        
        html = html.replace('', `<style>${css}</style>`);

        const logoDataUri = await imageToBase64(path.join(__dirname, 'assets', 'logo_unisma.png'));
        html = html.replace(/{{LOGO_SRC}}/g, logoDataUri);

        //bagian 1
        html = html.replace('{{COVER_MATKUL}}', data.cover_matkul || '&nbsp;');
        html = html.replace('{{COVER_SEMESTER}}', data.cover_semester || '&nbsp;');
        html = html.replace('{{COVER_KODE_MK}}', data.cover_kode_mk || '&nbsp;');
        html = html.replace('{{COVER_RUMPUN}}', data.cover_rumpun || '&nbsp;');
        html = html.replace('{{COVER_PRASYARAT}}', data.cover_prasyarat || '&nbsp;');
        html = html.replace('{{COVER_PENGEMBANG}}', data.cover_pengembang || '&nbsp;');
        html = html.replace('{{COVER_PENGAMPU}}', data.cover_pengampu || '&nbsp;');
        html = html.replace('{{COVER_PENGESAHAN}}', data.cover_pengesahan || '&nbsp;');
        html = html.replace('{{COVER_PRODI}}', data.cover_prodi || '&nbsp;');
        html = html.replace('{{COVER_PROGRAM}}', data.cover_program || '&nbsp;');
        html = html.replace('{{TAHUN}}', data.tahun || '&nbsp;');

        //bagian2
        html = html.replace('{{NAMA_MATKUL}}', data.nama_matkul || '&nbsp;');
        html = html.replace('{{DOSEN_PENGAMPU}}', data.dosen_pengampu || '&nbsp;');
        html = html.replace('{{KODE_MK}}', data.kode_mk || '&nbsp;');
        html = html.replace('{{BOBOT_SKS}}', data.bobot_sks || '&nbsp;');
        html = html.replace('{{TEORI_PERCENT}}', data.teori_percent || '0');
        html = html.replace('{{PRAKTIK_PERCENT}}', data.praktik_percent || '0');
        html = html.replace('{{DOSEN_PENGEMBANG}}', data.dosen_pengembang || '&nbsp;');
        html = html.replace('{{KAPRODI}}', data.kaprodi || '&nbsp;');
        html = html.replace('{{WAKIL_DEKAN}}', data.wakil_dekan || '&nbsp;');
        html = html.replace('{{DESKRIPSI_MK}}', (data.deskripsi_mk || '&nbsp;').replace(/\r?\n/g, '<br>'));

        const createHtmlList = (text) => {
            if (!text) return '';
            const items = text.split(/\r?\n/).filter(item => item.trim() !== '');
            if (items.length === 1) {
                return `<p>${items[0]}</p>`;
            }
            return '<ol>' + items.map(item => `<li>${item}</li>`).join('') + '</ol>';
        };
        html = html.replace('{{CPL_PRODI}}', createHtmlList(data.cpl_prodi));
        html = html.replace('{{CP_MK}}', createHtmlList(data.cp_mk));
        html = html.replace('{{OUTPUT_MK}}', createHtmlList(data.output_mk));
        html = html.replace('{{OUTCOME_DHP}}', createHtmlList(data.outcome_dhp));
        html = html.replace('{{MATERI}}', createHtmlList(data.materi));
        html = html.replace('{{PUSTAKA}}', createHtmlList(data.pustaka));

        //bagian 3
        for (let i = 1; i <= 5; i++) {
            html = html.replace(`{{METODE_${i}}}`, data[`metode_${i}`] || '&nbsp;');
            html = html.replace(`{{PERSEN_${i}}}`, data[`persen_${i}`] || '&nbsp;');
            for (let j = 1; j <= 5; j++) {
                html = html.replace(`{{CPMK_${i}_${j}}}`, data[`cpmk_${i}_${j}`] || '&nbsp;');
            }
        }

        //bagian 4
        for (let i = 1; i <= 12; i++) {
            html = html.replace(`{{KEMAMPUAN_${i}}}`, createHtmlList(data[`kemampuan_${i}`]));
            html = html.replace(`{{INDIKATOR_${i}}}`, createHtmlList(data[`indikator_${i}`]));
            html = html.replace(`{{METODE_NILAI_${i}}}`, createHtmlList(data[`metode_nilai_${i}`]));
            html = html.replace(`{{DARING_${i}}}`, createHtmlList(data[`daring_${i}`]));
            html = html.replace(`{{LURING_${i}}}`, createHtmlList(data[`luring_${i}`]));
            html = html.replace(`{{ESTIMASI_${i}}}`, data[`estimasi_${i}`] || '');
            html = html.replace(`{{MATERI_RINCI_${i}}}`, createHtmlList(data[`materi_rinci_${i}`]));
            html = html.replace(`{{BOBOT_NILAI_${i}}}`, data[`bobot_nilai_${i}`] || '');
        }

        //proses cetak pdf
        const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
        const page = await browser.newPage();
        await page.setContent(html, { waitUntil: 'networkidle0' });
        
        const pdfBuffer = await page.pdf({
            printBackground: true,
            format: 'A4',
            landscape: true, 
            margin: { top: '1.58cm', right: '2.03cm', bottom: '1.58cm', left: '3.08cm' }
        });

        await browser.close();

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'attachment; filename=RPS.pdf');
        res.send(pdfBuffer);

    } catch (error) {
        console.error("Error generating PDF:", error);
        res.status(500).send("Gagal membuat PDF.");
    }
});

app.listen(port, () => {
    console.log(`Server berjalan! Buka http://localhost:${port} untuk mengisi form.`);
});