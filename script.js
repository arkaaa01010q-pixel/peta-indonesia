const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const mapStage = document.getElementById("mapStage");

const STROGE_KEY = "indonesia-map-planner-v1";
const labelLayar = document.getElementById("labelLayer");

const pinModal = document.getElementById("pinModal");
const pinFrom = document.getElementById("pinForm");
const pinNameInput = document.getElementById("pinNameInput");
const cancelPinBtn = document.getElementById("cancelPinBtn");
const closePinBtn = document.getElementById("closePinBtn")

const mapImage = new Image();
mapImage.src = "indonesia.svg";
const pinImage = new Image();
pinImage.src = "map-pin.svg"

const stage = {
    view :{
        scale : 1,
        minScale : 1,
        maxScale : 6,
        offsetX : 0,
        offsetY : 0,
    },
    pointer :{
        panning : false ,   //status pointer
        lastX : 0,  
        lastY : 0,
        canvasX : 0,
        canvasY : 0,
    },
    pins : [],
    connection : [],
    peddingPinMapPos : null,
    connectFromPinId : null,
}


function resizeCanavs(){
    const rect = mapStage.getBoundingClientRect();
    canvas.width = Math.max(1,Math.round(rect.width));
    canvas.height = Math.max(1,Math.round(rect.height));
    fitMap();
    render();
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
    stage.view.offsetX = (canvas.width - drawW) /2;
    stage.view.offsetY = (canvas.height - drawH) /2;
}

function render(){  //menggambar ulang peta
    ctx.clearRect(0,0,canvas.width,canvas.height);

    const drawW = mapImage.width * stage.view.scale
    const drawH = mapImage.height * stage.view.scale;

    ctx.drawImage(mapImage,stage.view.offsetX , stage.view.offsetY , drawW ,drawH);
    clamViewOffice()
    darwPin();
    rendersLabel();
}

function clamViewOffice(){
    const drawW = mapImage.width * stage.view.scale;
    const drawH = mapImage.height * stage.view.scale;

    const minX = Math.min(0,canvas.width - drawW);
    const maxX = Math.max(0,canvas.width - drawW);
    const minY = Math.min(0,canvas.height - drawH);
    const maxY = Math.max(0,canvas.height - drawH);

    stage.view.offsetX = Math.min(maxX , Math.max(minX , stage.view.offsetX));
    stage.view.offsetY = Math.min(maxY , Math.max(minY , stage.view.offsetY));
};

function zoom(nextSlace , cursorX , cursorY){
    const stageOld = stage.view.scale;
    const clamped = Math.max(stage.view.minScale , Math.min(stage.view.maxScale,nextSlace));        //membatasi ukuran skala

    if(Math.abs(clamped - stageOld) < 0.00001) return;

    //mencari koordinat kursor
    const mapX = (cursorX - stage.view.offsetX) / stageOld;
    const mapY = (cursorY - stage.view.offsetY) / stageOld;

    stage.view.scale = clamped;
    stage.view.offsetX = cursorX - mapX * clamped;
    stage.view.offsetY = cursorY - mapY * clamped;
    clamViewOffice();
    render();
}


//2

//fungsi save dan id unik
function uid(previx){
    return `${previx}-${Date.now()}-${Math.random().toString(30).slice(2,8)}`;
};
function saveState(){
    localStorage.setItem(STROGE_KEY,JSON.stringify({
        pins : stage.pins,
        connection : stage.connection
    }))
};
function loadState(){
    try{
        const raw = localStorage.getItem(STROGE_KEY);
        if(!raw)return;
        const parsed = JSON.parse(raw);
        if(Array.isArray(parsed.pins)) stage.pins = parsed.pins;
        if(Array.isArray(parsed.connection)) stage.connection = parsed.connection
    }catch(error){
        console.warn("failed to error",error);
    }
}

//fungsi koordinat
function mapToScreen(mapx,mapy){        //mengubah posisi saaat zoom
    return{
        x : mapx * stage.view.scale + stage.view.offsetX,
        y : mapy * stage.view.scale + stage.view.offsetY
    }
}
function screenToMap(screenX,screenY){
    return{
        x : (screenX -stage.view.offsetX) /stage.view.scale,
        y : (screenY - stage.view.offsetY)/ stage.view.scale,
    }
}

//membaut gambar
function darwPin(){
    if(!pinImage.complete)return;
    const pinW = 32;
    const pinH = 32;
    stage.pins.forEach((pin)=>{
        const point = mapToScreen(pin.x ,pin.y);
        const drawX = point.x  -pinW/2;
        const drawY = point.y - pinH/2;
        ctx.drawImage(pinImage,drawX,drawY,pinW,pinH)
    })
}
function openPinModel(mapPossition){
    stage.peddingPinMapPos = mapPossition;
    if(pinNameInput) pinNameInput.value = "";
    if(pinModal) pinModal.classList.remove("hidden");
    if(pinNameInput) pinNameInput.focus();
}
function addPin(name,position){
    const norma = name.trim();
    if(!norma) return;
    if(stage.pins.some((pin)=>pin.name === norma)){
        alert("nama sudah digunakan");
        return;
    }
    stage.pins.push({
        id : uid("pin"),
        name : norma,
        x : position.x,
        y : position.y
    });
    saveState();
    render();
}

function rendersLabel(e){
    if(!labelLayar)return;
    labelLayar.innerHTML = "";

    stage.pins.forEach((pin)=>{
        const point = mapToScreen(pin.x , pin.y);

        const label = document.createElement("div");
        label.className = "pin-label";

        if(stage.connectFromPinId === pin.id){
            label.classList.add("connecting")
        };
        label.style.left = `${point.x + 12}px`;
        label.style.top = `${point.y - 40}px`;

        const name = document.createElement("span");
        name.className  = 'pin-name';
        name.textContent = pin.name;

        const connectButton = document.createElement("button");
        connectButton.type = "button";
        connectButton.className = "label-btn";
        connectButton.title = "Connect";
        connectButton.textContent = "<>";
        connectButton.addEventListener("click",(e)=>{
            e.stopPropagation();

        });

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "label-btn delete";
        deleteButton.title = "Delete-point";
        deleteButton.textContent = "Del";
        deleteButton.addEventListener("click",(e)=>{
            e.stopPropagation();
            deletePin(pin.id)
        });

        label.appendChild(name);
        label.appendChild(connectButton);
        label.appendChild(deleteButton);
        labelLayar.appendChild(label);
    })

}

//mengenai canvas dobelClik
function handleDoubleClik(e){
    if(!mapImage.complete || !pinImage.complete)return;
    const rect = canvas.getBoundingClientRect();
    const drawX = e.clientX - rect.left;
    const drawY = e.clientY - rect.top;
    const mapPossition = screenToMap(drawX,drawY);
    openPinModel(mapPossition);
}

//fungsi cancel
function closeBtn(){
    if(pinModal) pinModal.classList.add("hidden");
    stage.peddingPinMapPos = null;
}

//fungsi delete
function deletePin(pinId){
    stage.pins = stage.pins.filter((pin)=>pin.id !== pinId);
    stage.connection = stage.connection.filter((con)=>{
        return con.fromPinId !== pinId && con.toPinId !== pinId
    });
    if(stage.connectFromPinId === pinId){
        stage.connectFromPinId = null
    }
    saveState();
    render();
}





function setupEvent(){
    window.addEventListener("resize",resizeCanavs);

    canvas.addEventListener("wheel",(e)=>{
        if(!e.ctrlKey) return;
        e.preventDefault();

        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const zom = e.deltaY < 0 ? 1.08 : 0.92;
        zoom(stage.view.scale * zom, x,y);
    },{passive:false});
    
    window.addEventListener("keydown",(e)=>{
        if(e.ctrlKey &&(e.key === "+" || e.key === "=")){
            e.preventDefault();
            zoom(stage.view.scale * 1.08 , stage.pointer.canvasX , stage.pointer.canvasY);
        }
        if(e.ctrlKey && e.key === "-"){
            e.preventDefault();
            zoom(stage.view.scale * 0.92 ,stage.pointer.canvasX,stage.pointer.canvasY);
        }
    });
    canvas.addEventListener("mousedown",(e)=>{
        if(stage.view.scale <= stage.view.minScale + 0.0001) return;
        
        stage.pointer.panning = true;
        stage.pointer.lastX = e.clientX;
        stage.pointer.lastY = e.clientY;
        canvas.style.cursor = "grabbing";
    });
    canvas.addEventListener("mousemove",(e)=>{
        const rect = canvas.getBoundingClientRect();
        stage.pointer.canvasX = e.clientX - rect.left;
        stage.pointer.canvasY = e.clientY - rect.top
    });
    window.addEventListener("mousemove",(e)=>{
        if(!stage.pointer.panning) return;

        const x = e.clientX - stage.pointer.lastX;
        const y = e.clientY - stage.pointer.lastY;

        stage.pointer.lastX = e.clientX;
        stage.pointer.lastY = e.clientY;

        stage.view.offsetX += x;
        stage.view.offsetY += y;
        clamViewOffice();
        render();
    });
    window.addEventListener("mouseup",(e)=>{
        stage.pointer.panning = false;
        canvas.style.cursor = "crosshair";
    });


    canvas.addEventListener("dblclick",(e)=>{
        e.preventDefault();
        handleDoubleClik(e);
    });
    if(pinFrom){
        pinFrom.addEventListener("submit",(e)=>{
            e.preventDefault();
            if(!stage.peddingPinMapPos) return;
            addPin(pinNameInput.value ,stage.peddingPinMapPos);
            closeBtn();            
        })
    }

    if(cancelPinBtn){
        cancelPinBtn.addEventListener("click",closeBtn);
    };
    if(closePinBtn){
        closePinBtn.addEventListener("click",closeBtn)
    }
}

function init(){
    loadState();
    setupEvent();
    Promise.all([
        new Promise((resolve)=>{
            if(pinImage.complete) resolve();
            pinImage.onload = resolve
        }), 
        new Promise((resolve)=>{
            if(mapImage.complete)resolve();
            mapImage.onload = resolve;
        })
    ]).then(()=>{
        resizeCanavs();
        stage.pointer.canvasX = canvas.width / 2;
        stage.pointer.canvasY = canvas.height /2;
        render();
    })
}
init();