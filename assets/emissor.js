'use strict';

document.getElementById('logoHeader').src = LOGO_BASE64;
addPaymentRow();
document.getElementById('dataContrato').valueAsDate = new Date();

INOVI.iniciar();
