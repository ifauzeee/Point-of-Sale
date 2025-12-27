
export const parseRupiah = (value) => {

    if (value === null || value === undefined || (typeof value !== 'string' && typeof value !== 'number')) {
        return '';
    }
    return String(value).replace(/[^0-9]/g, '');
};

export const formatRupiah = (value) => {
    try {
        const cleanValue = parseRupiah(value);

        if (cleanValue === '') {
            return '';
        }
        const number = Number(cleanValue);

        if (isNaN(number)) {
            return '';
        }
        return new Intl.NumberFormat('id-ID', {
            style: 'currency', currency: 'IDR', minimumFractionDigits: 0, maximumFractionDigits: 0,
        }).format(number);
    } catch (error) {
        console.error('Format Rupiah error:', error.message);
        return '';
    }
};