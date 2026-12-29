const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const mapStage = document.getElementById("mapStage");

const mapImage = new Image();
mapImage.src = "indonesia.svg";

const stage = {
    view :{
        scale : 1,
        minScale : 1,
        maxScale : 6,
        officeX : 0,
        officeY : 0,
    },
}


function resizeCanavs(){
    const rect = mapStage.getBoundingClientRect();
    canvas.width = Math.max(1,Math.round(rect.width));
    canvas.height = Math.max(1,Math.round(rect.height));
}
function fitMap(){
    if(!mapImage.width || !mapImage.height || !canvas.width || !canvas.height) return;

    const cover = Math.max(
        canvas.width / mapImage.width,
        canvas.height / mapImage.height
    );

    stage.view.minScale = cover;
    if(stage.view.scale < cover){
        stage.view.scale = cover
    };

    //membuat skala peta
    const drawW = mapImage.width * stage.view.scale;
    const drawH = mapImage.height * stage.view.scale;

    //menepatkan peta ditenngah
    stage.view.officeX = (canvas.width - drawW) /2;
    stage.view.officeY = (canvas.height - drawH) /2;
}

function render(){  //menggambar ulang peta
    ctx.clearRect(0,0,canvas.width,canvas.height);

    
}