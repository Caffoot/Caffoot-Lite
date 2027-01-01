// Export only the already-authorised records and geometry supplied by the active view.
(() => {
    'use strict';

    const encoder = new TextEncoder();
    const landscape = [841.89, 595.28];
    const portrait = [595.28, 841.89];

    function exportText(value) {
        return String(value ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
            .replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '\ufffd');
    }

    function escapedXml(value) {
        return exportText(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&apos;')
            .replace(/\r\n?|\n/g, '&#10;').replace(/\t/g, '&#9;');
    }

    function coordinate(value) {
        if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > 1e7)
            throw new TypeError('Invalid diagram coordinate.');
        return Number(value.toFixed(3));
    }

    function positiveSize(value) {
        const size = coordinate(value);
        if (size <= 0) throw new TypeError('Invalid diagram size.');
        return size;
    }

    function diagramNodes(nodes) {
        const byId = new Map();
        for (const item of nodes) {
            if (typeof item.id !== 'string' || !item.id || byId.has(item.id))
                throw new TypeError('Diagram objects need distinct identifiers.');
            byId.set(item.id, {
                x: coordinate(item.x), y: coordinate(item.y),
                width: positiveSize(item.width), height: positiveSize(item.height),
                label: exportText(item.label), lines:item.lines,
                wireless: item.wireless === true,
                artwork: item.graphic, artTop:item.artTop, textTop:item.textTop,
                equipmentHeight: item.graphic && item.artHeight
            });
        }
        return byId;
    }

    function equipmentArtworkBox(node) {
        if (!node.artwork || node.width <= 26) return null;
        return {x:13, y:node.artTop??5, width:node.width - 26, height:node.equipmentHeight};
    }

    function wirelessSvg() {
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#334866" stroke-width="1.5">' +
            topology.wirelessSymbol().map(line => '<polyline points="' +
                line.map(point => point.join(',')).join(' ') + '"/>').join('') + '</svg>';
    }

    // Draw.io positions a label by its distance along the connector, including turns around other rows.
    function labelPosition(edge) {
        let length=0, travel=0, closest=Infinity;
        for(let i=1;i<edge.route.length;i++){
            const [x,y]=edge.route[i-1],[nextX,nextY]=edge.route[i];
            const clamp=(value,a,b)=>Math.min(Math.max(a,b),Math.max(Math.min(a,b),value));
            const px=clamp(edge.labelX,x,nextX),py=clamp(edge.labelY,y,nextY);
            const distance=Math.hypot(edge.labelX-px,edge.labelY-py);
            if(distance<closest){
                closest=distance;
                travel=length+Math.hypot(px-x,py-y);
            }
            length+=Math.hypot(nextX-x,nextY-y);
        }
        return length?2*travel/length-1:0;
    }

    function drawioDiagram({title, nodes, edges, groups = []}) {
        const locations = diagramNodes(nodes);
        // Draw.io reserves IDs 0 and 1 for the root and its default layer.
        const cells = [0, 1].map(id => '<mxCell id="' + id + '"' + (id ? ' parent="0"' : '') + '/>');
        const ids = new Map();
        for (const [index, group] of groups.entries()) {
            cells.push('<mxCell id="vlan-group-' + index + '" value="' + [group.label,...(group.details ?? [])].map(escapedXml).join('&#10;') +
                '" style="rounded=1;dashed=1;strokeColor=#6553ac;fillColor=none;verticalAlign=top;html=0;" vertex="1" parent="1"><mxGeometry x="' +
                group.x + '" y="' + group.y + '" width="' + group.width + '" height="' +
                group.height + '" as="geometry"/></mxCell>');
        }
        for (const [id, node] of locations) {
            const key = 'node-' + ids.size;
            ids.set(id, key);
            if (node.wireless) {
                const image = wirelessSvg();
                cells.push('<mxCell id="' + key + '-symbol" value="" style="shape=image;image=data:image/svg+xml,' +
                    escapedXml(encodeURIComponent(image)) + ';" vertex="1" parent="1"><mxGeometry x="' +
                    (node.x + (node.width - 24) / 2) + '" y="' + (node.y + 3) +
                    '" width="24" height="24" as="geometry"/></mxCell>');
            }
            const artwork = equipmentArtworkBox(node);
            cells.push('<mxCell id="' + key + '" value="' + escapedXml(node.lines.join('\n')) +
                '" style="rounded=1;whiteSpace=wrap;html=0;' + (node.wireless ? 'fillColor=none;spacingTop=24;' : '') +
                (artwork ? 'verticalAlign=top;spacingTop=' + (node.textTop ?? artwork.height + 5) + ';' : '') +
                '" vertex="1" parent="1"><mxGeometry x="' +
                node.x + '" y="' + node.y + '" width="' + node.width + '" height="' +
                node.height + '" as="geometry"/></mxCell>');
            if (artwork) cells.push('<mxCell id="' + key + '-artwork" value="" ' +
                'style="shape=image;imageAspect=1;movable=0;connectable=0;image=data:image/svg+xml,' +
                escapedXml(encodeURIComponent(node.artwork)) + ';" vertex="1" parent="' + key + '">' +
                '<mxGeometry x="' + artwork.x + '" y="' + artwork.y + '" width="' + artwork.width +
                '" height="' + artwork.height + '" as="geometry"/></mxCell>');
        }
        for (const [index, edge] of edges.entries()) {
            if (!ids.has(edge.source) || !ids.has(edge.target)) continue;
            const dashed = logicalLink(edge) ? 'dashed=1;strokeColor=#6553ac;' :
                wirelessLink(edge) ? 'dashed=1;dashPattern=3 5;' : '';
            const waypoints = edge.route ? '<Array as="points">' + edge.route.slice(1, -1)
                .map(([x,y]) => '<mxPoint x="' + coordinate(x) + '" y="' + coordinate(y) + '"/>')
                .join('') + '</Array>' : '';
            const anchor=(side,node,point)=>side+'X='+((point[0]-node.x)/node.width)+';'+
                side+'Y='+((point[1]-node.y)/node.height)+';'+side+'Perimeter=0;';
            const anchors = 'noEdgeStyle=1;labelBackgroundColor=#ffffff;strokeColor='+edge.colour+';'+
                anchor('exit',locations.get(edge.source),edge.route[0])+anchor('entry',locations.get(edge.target),edge.route.at(-1));
            const position=labelPosition(edge);
            cells.push('<mxCell id="edge-' + index + '" value="' + escapedXml(edge.lines.join('\n')) +
                '" style="html=0;' + dashed + 'endArrow=' + (edge.directed ? 'classic' : 'none') + ';' + anchors + '" edge="1" parent="1" source="' +
                ids.get(edge.source) + '" target="' + ids.get(edge.target) + '"><mxGeometry relative="1" x="' + position + '" as="geometry">' +
                waypoints + '</mxGeometry></mxCell>');
        }
        return '<?xml version="1.0" encoding="UTF-8"?><mxfile compressed="false"><diagram id="topology" name="' +
            escapedXml(title) + '"><mxGraphModel><root>' + cells.join('') +
            '</root></mxGraphModel></diagram></mxfile>';
    }

    // Only visible labels and the resolved artwork leave the application. File IDs are local to this snapshot.
    function excalidrawDiagram({title, nodes, edges, groups = []}) {
        const locations=diagramNodes(nodes), shapes=new Map(), files={}, elements=[];
        const assets=new Map(), now=Date.now();
        const context=drawingContext(document.createElement('canvas'),14);
        function element(type, fields){
            const number=elements.length+1;
            const item={id:'item-'+number,type,angle:0,strokeColor:'#334866',backgroundColor:'transparent',
                fillStyle:'solid',strokeWidth:1,strokeStyle:'solid',roughness:0,opacity:100,groupIds:[],
                frameId:null,roundness:null,seed:number*2371,version:1,versionNonce:number*7307,
                isDeleted:false,boundElements:[],updated:now,link:null,locked:false,...fields};
            elements.push(item);
            return item;
        }
        function label(parent,lines,midX,midY,size,align='middle'){
            context.font=size+'px Arial, sans-serif';
            const width=Math.ceil(Math.max(...lines.map(line=>context.measureText(line).width)));
            const height=lines.length*size*1.25;
            const text=exportText(lines.join('\n'));
            const item=element('text',{x:midX-width/2,y:midY-height/2,width,height,
                fontSize:size,fontFamily:2,textAlign:'center',verticalAlign:align,lineHeight:1.25,
                text,originalText:text,autoResize:true,containerId:parent?.id??null,
                groupIds:parent?.groupIds??[],strokeColor:parent?.strokeColor??'#16344b'});
            if(parent)parent.boundElements.push({type:'text',id:item.id});
        }
        function image(shape,svg,height,top=6){
            if(!assets.has(svg)){
                const id='artwork-'+(assets.size+1);
                let bytes='';
                for(const byte of encoder.encode(svg))bytes+=String.fromCharCode(byte);
                files[id]={id,mimeType:'image/svg+xml',created:now,dataURL:'data:image/svg+xml;base64,'+btoa(bytes)};
                assets.set(svg,id);
            }
            const view=new DOMParser().parseFromString(svg,'image/svg+xml').documentElement.viewBox.baseVal;
            const scale=Math.min((shape.width-16)/view.width,height/view.height);
            const width=view.width*scale, tall=view.height*scale;
            element('image',{x:shape.x+(shape.width-width)/2,y:shape.y+top+(height-tall)/2,width,height:tall,
                groupIds:shape.groupIds,fileId:assets.get(svg),status:'saved',scale:[1,1],strokeColor:'transparent'});
        }
        label(null,[title],Math.max(...nodes.map(node=>node.x+node.width),0)/2,-20,18);
        for(const group of groups.filter(item=>item.label)){
            const {x,y,width,height}=group;
            element('rectangle',{x,y,width,height,strokeStyle:'dashed',strokeColor:'#476887'});
            label(null,[group.label,...group.details],x+width/2,y+27,14);
        }
        for(const node of nodes){
            const {x,y,width,height,artwork}=locations.get(node.id);
            const shape=element('rectangle',{x,y,width,height,groupIds:['group-'+shapes.size],
                backgroundColor:node.logical?'#f3f0ff':'#ffffff',strokeStyle:node.logical?'dashed':'solid',
                roundness:{type:3}});
            shapes.set(node.id,shape);
            if(artwork)image(shape,artwork,node.artHeight,node.artTop);
            if(node.wireless)image(shape,wirelessSvg(),24);
            const above=artwork||node.wireless;
            label(shape,node.lines,x+width/2,y+(above?height-6-node.lines.length*8.75:height/2),14,above?'bottom':'middle');
        }
        for(const edge of edges){
            const source=shapes.get(edge.source),target=shapes.get(edge.target);
            if(!source||!target)continue;
            const start=edge.route[0],end=edge.route.at(-1),gap=4;
            // Keep the binding on the tile and the arrowhead just outside its edge.
            const inset=(point,next)=>point.map((value,i)=>value+Math.sign(next[i]-value)*gap);
            const [x,y]=inset(start,edge.route[1]);
            const finish=inset(end,edge.route.at(-2));
            // Keep the caption at the middle point without cutting across a bend on longer links.
            const turns=edge.route.slice(1,-1);
            const split=turns.findIndex(point=>point[1]===edge.labelY)+1;
            const before=[[x,y],...turns.slice(0,split)];
            const after=[finish,...turns.slice(split).reverse()];
            const centre=[edge.labelX,edge.labelY];
            for(const side of [before,after]){
                while(side.length>1&&side.at(-1).every((value,i)=>value===centre[i]))side.pop();
            }
            const count=Math.max(before.length,after.length);
            for(const side of [before,after]){
                while(side.length<count){
                    const next=side[1]||centre;
                    side.splice(1,0,side[0].map((value,i)=>(value+next[i])/2));
                }
            }
            const points=[...before,centre,...after.reverse()].map(([px,py])=>[px-x,py-y]);
            const extent=i=>Math.max(...points.map(p=>p[i]))-Math.min(...points.map(p=>p[i]));
            const binding=(box,point)=>({elementId:box.id,focus:0,gap,
                fixedPoint:[(point[0]-box.x)/box.width,(point[1]-box.y)/box.height]});
            const arrow=element('arrow',{x,y,points,width:extent(0),height:extent(1),strokeColor:edge.colour,strokeWidth:2,
                strokeStyle:logicalLink(edge)||wirelessLink(edge)?'dashed':'solid',
                startBinding:binding(source,start),endBinding:binding(target,end),
                startArrowhead:null,endArrowhead:edge.directed?'arrow':null,elbowed:false,lastCommittedPoint:null});
            for(const box of [source,target])box.boundElements.push({type:'arrow',id:arrow.id});
            label(arrow,edge.lines,edge.labelX,edge.labelY,13);
        }
        return JSON.stringify({type:'excalidraw',version:2,source:'https://github.com/Caffoot/Caffoot-Lite',
            elements,appState:{gridSize:null,viewBackgroundColor:'#ffffff'},files});
    }

    function csvCell(value) {
        const text = exportText(value);
        // Preserve numbers and ordinary prose; neutralise formula text only in the export.
        const safe = /^[\t\r\n]|^[\s\p{Cf}]*[=+\-@]/u.test(text) ? "'" + text : text;
        return '"' + safe.replace(/"/g, '""') + '"';
    }

    function listCsv(columns, rows) {
        return '\ufeff' + [columns, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
    }

    function listText(title, columns, rows) {
        return [exportText(title), ...rows.map(row => columns.map((column, index) =>
            exportText(column) + ': ' + exportText(row[index]).replace(/\r\n?|\n/g, '\n  ')).join('\n'))].join('\n\n') + '\n';
    }

    function pdfString(text) {
        return '(' + text.replace(/[()\\]/g, '\\$&') + ')';
    }

    function utf16PdfText(text) {
        let hex = 'feff';
        for (let index = 0; index < text.length; index++)
            hex += text.charCodeAt(index).toString(16).padStart(4, '0');
        return '<' + hex + '>';
    }

    function pdfStream(dictionary, bytes) {
        return [encoder.encode('<< /Length ' + bytes.length + ' ' + dictionary + ' >>\nstream\n'),
            bytes, encoder.encode('\nendstream')];
    }

    function pdfBytes(objects) {
        const parts = [encoder.encode('%PDF-1.4\n'), Uint8Array.of(37, 226, 227, 207, 211, 10)];
        const offsets = [0];
        let length = parts.reduce((sum, part) => sum + part.length, 0);
        for (const [index, object] of objects.entries()) {
            offsets.push(length);
            const chunks = [encoder.encode((index + 1) + ' 0 obj\n'),
                ...(typeof object === 'string' ? [encoder.encode(object)] : object),
                encoder.encode('\nendobj\n')];
            for (const chunk of chunks) { parts.push(chunk); length += chunk.length; }
        }
        parts.push(encoder.encode('xref\n0 ' + offsets.length + '\n0000000000 65535 f \n' +
            offsets.slice(1).map(offset => String(offset).padStart(10, '0') + ' 00000 n \n').join('') +
            'trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\nstartxref\n' + length + '\n%%EOF\n'));
        return new Blob(parts, {type: 'application/pdf'});
    }

    function drawingContext(canvas, size) {
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Unable to render PDF labels in this browser.');
        context.font = size + 'px Arial, sans-serif';
        return context;
    }

    function pdfColour(value, fallback) {
        const colour = /^#[0-9a-f]{6}$/i.test(value || '') ? value : fallback;
        return [1,3,5].map(index => coordinate(parseInt(colour.slice(index, index + 2), 16) / 255)).join(' ');
    }

    function jpegBytes(canvas, message) {
        const jpeg = canvas.toDataURL('image/jpeg', 0.96);
        if (!jpeg.startsWith('data:image/jpeg;base64,')) throw Error(message);
        return Uint8Array.from(atob(jpeg.slice(jpeg.indexOf(',') + 1)), character => character.charCodeAt(0));
    }

    function unicodeLabel(canvas, imageCache, objects, text, size, colour, background) {
        const key = JSON.stringify([text, size, colour, background]);
        if (imageCache.has(key)) return imageCache.get(key);
        const density = 3;
        const measure = drawingContext(canvas, size);
        const metrics = measure.measureText(text);
        const left = Math.max(0, metrics.actualBoundingBoxLeft) + 1;
        const right = Math.max(metrics.width, metrics.actualBoundingBoxRight) + 1;
        const ascent = Math.max(size, metrics.actualBoundingBoxAscent) + 1;
        const descent = Math.max(size * 0.25, metrics.actualBoundingBoxDescent) + 1;
        const pixelWidth = Math.ceil((left + right) * density);
        const pixelHeight = Math.ceil((ascent + descent) * density);
        if (pixelWidth > 16384 || pixelHeight > 2048) throw new TypeError('PDF label does not fit the page.');
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
        const context = drawingContext(canvas, size);
        context.scale(density, density);
        context.fillStyle = background;
        context.fillRect(0, 0, pixelWidth / density, pixelHeight / density);
        context.fillStyle = colour;
        context.fillText(text, left, ascent);
        const bytes = jpegBytes(canvas, 'Unable to render PDF text.');
        objects.push(pdfStream('/Type /XObject /Subtype /Image /Width ' + pixelWidth + ' /Height ' + pixelHeight +
            ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode', bytes));
        const image = {objectId: objects.length, left, descent, width: pixelWidth / density, height: pixelHeight / density};
        imageCache.set(key, image);
        return image;
    }

    function pageText(item, height, objects, images, canvas, imageCache) {
        const x = coordinate(item.x), y = coordinate(height - coordinate(item.y)), size = positiveSize(item.size ?? 11);
        const text = exportText(item.text).replace(/[\r\n\t]/g, ' ');
        const colour = /^#[0-9a-f]{6}$/i.test(item.colour || '') ? item.colour : '#11213a';
        if (!text) return '';
        const command = 'BT /F1 ' + size + ' Tf 1 0 0 1 ' + x + ' ' + y + ' Tm ';
        if (/^[\u0020-\u007e]+$/.test(text))
            return 'q ' + pdfColour(colour, '#11213a') + ' rg ' + command + pdfString(text) + ' Tj ET Q\n';
        const background = /^#[0-9a-f]{6}$/i.test(item.background || '') ? item.background : '#ffffff';
        const image = unicodeLabel(canvas, imageCache, objects, text, size, colour, background);
        const key = 'Im' + image.objectId;
        images.set(key, image.objectId);
        return 'q ' + coordinate(image.width) + ' 0 0 ' + coordinate(image.height) + ' ' +
            coordinate(x - image.left) + ' ' + coordinate(y - image.descent) + ' cm /' + key + ' Do Q\n' +
            '/Span << /ActualText ' + utf16PdfText(text) + ' >> BDC q ' + command +
            '3 Tr (.) Tj ET Q EMC\n';
    }

    function logicalLink(edge) {
        return edge.kind==='logical';
    }

    function wirelessLink(edge) {
        return edge.kind==='wireless'||edge.kind==='wan';
    }

    function pdfShape(item, height) {
        const x = coordinate(item.x), y = coordinate(height - coordinate(item.y));
        const stroke = pdfColour(item.stroke, '#334866');
        const dash = item.dashed === 'wireless' ? '[3 5] 0 d ' : item.dashed ? '[5 4] 0 d ' : '';
        if (item.kind === 'line') return 'q ' + dash + stroke + ' RG ' + x + ' ' + y + ' m ' + coordinate(item.x2) + ' ' +
            coordinate(height - coordinate(item.y2)) + ' l S Q\n';
        if (item.kind !== 'rect') throw new TypeError('Unknown PDF drawing item.');
        const width = positiveSize(item.width), tall = positiveSize(item.height);
        return 'q ' + dash + stroke + ' RG ' + (item.fill ? pdfColour(item.fill, '#ffffff') + ' rg ' : '') +
            x + ' ' + coordinate(y - tall) + ' ' + width + ' ' + tall + ' re ' + (item.fill ? 'B' : 'S') + ' Q\n';
    }

    async function rasterEquipmentArtwork(source, canvas) {
        const image = new Image();
        image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(source);
        try { await image.decode(); }
        catch (_) { throw Error('Unable to render equipment artwork for this PDF.'); }
        const ratio = image.naturalWidth / image.naturalHeight;
        if (!Number.isFinite(ratio) || ratio <= 0) throw Error('Invalid equipment artwork dimensions.');
        const longest = 520;
        canvas.width = Math.max(1, Math.round(Math.min(longest, longest * ratio)));
        canvas.height = Math.max(1, Math.round(Math.min(longest, longest / ratio)));
        const context = drawingContext(canvas, 10);
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        return {width:canvas.width, height:canvas.height,
            bytes:jpegBytes(canvas, 'Unable to render equipment artwork for this PDF.')};
    }

    function pdfArtwork(item, height, objects, images, imageCache) {
        const graphic = item.graphic;
        if (!imageCache.has(graphic)) {
            objects.push(pdfStream('/Type /XObject /Subtype /Image /Width ' + graphic.width + ' /Height ' + graphic.height +
                ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode', graphic.bytes));
            imageCache.set(graphic, objects.length);
        }
        const objectId = imageCache.get(graphic);
        const key = 'Im' + objectId;
        images.set(key, objectId);
        const x = coordinate(item.x), y = coordinate(height - item.y - item.height);
        const clip = item.clip;
        const mask = [coordinate(clip.x), coordinate(height - clip.y - clip.height),
            positiveSize(clip.width), positiveSize(clip.height)].join(' ');
        return 'q ' + mask + ' re W n ' + positiveSize(item.width) + ' 0 0 ' + positiveSize(item.height) +
            ' ' + x + ' ' + y + ' cm /' + key + ' Do Q\n';
    }

    function pdfDocument(pages) {
        if (!Array.isArray(pages) || !pages.length) throw new TypeError('The PDF has no pages.');
        const pageIds = [], objects = ['<< /Type /Catalog /Pages 2 0 R >>', '',
            '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'];
        const canvas = document.createElement('canvas'), imageCache = new Map();
        for (const {width, height, items} of pages) {
            const pageWidth = positiveSize(width), pageHeight = positiveSize(height);
            if (pageWidth > 14400 || pageHeight > 14400) throw new TypeError('PDF page exceeds the supported size.');
            const images = new Map();
            const content = items.map(item => item.kind === 'text'
                ? pageText(item, pageHeight, objects, images, canvas, imageCache)
                : item.kind === 'artwork' ? pdfArtwork(item, pageHeight, objects, images, imageCache)
                : pdfShape(item, pageHeight)).join('');
            objects.push(pdfStream('', encoder.encode(content)));
            const streamId = objects.length;
            const resources = [...images].map(([key, ref]) => '/' + key + ' ' + ref + ' 0 R').join(' ');
            objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pageWidth + ' ' + pageHeight +
                '] /Resources << /Font << /F1 3 0 R >> /XObject << ' + resources +
                ' >> >> /Contents ' + streamId + ' 0 R >>');
            pageIds.push(objects.length);
        }
        objects[1] = '<< /Type /Pages /Count ' + pageIds.length + ' /Kids [' +
            pageIds.map(ref => ref + ' 0 R').join(' ') + '] >>';
        return pdfBytes(objects);
    }

    function wrappedLines(text, context, available) {
        const output = [];
        for (const paragraph of exportText(text).replace(/\r\n?/g, '\n').split('\n')) {
            let line = '';
            for (const word of paragraph.trim().split(/\s+/)) {
                if (line && context.measureText(line + ' ' + word).width > available) {
                    output.push(line);
                    line = '';
                }
                if (context.measureText(word).width <= available) {
                    line = line ? line + ' ' + word : word;
                    continue;
                }
                for (const character of word) {
                    if (line && context.measureText(line + character).width > available) {
                        output.push(line);
                        line = '';
                    }
                    line += character;
                }
            }
            output.push(line);
        }
        return output;
    }

    function titleItems(title, width, context) {
        return wrappedLines(title, context, width - 80)
            .map((text, index) => ({kind: 'text', text, size: 15, x: 36, y: 38 + index * 18}));
    }

    function listPdf(title, columns, rows) {
        const [width, height] = landscape, pages = [], inset = 36, size = 10, lineHeight = 15;
        const bodyContext = drawingContext(document.createElement('canvas'), size);
        const headingContext = drawingContext(document.createElement('canvas'), 15);
        const heading = titleItems(title, width, headingContext);
        const columnWidth = (width - inset * 2) / columns.length;
        const wrapped = row => row.map(cell => wrappedLines(cell, bodyContext, columnWidth - 16));
        let items, y;
        function startPage() {
            items = [...heading];
            y = 48 + heading.length * 18;
            pages.push({width, height, items});
        }
        function drawCells(cells, offset, count, header) {
            const rowHeight = count * lineHeight + 10;
            for (const [column, lines] of cells.entries()) {
                const x = inset + column * columnWidth;
                items.push({kind:'rect', x, y, width:columnWidth, height:rowHeight,
                    ...(header ? {fill:'#e9f0f9'} : {})});
                for (let row = 0; row < count; row++) {
                    const text = lines[offset + row];
                    if (text) items.push({kind:'text', x:x + 7, y:y + 16 + lineHeight * row, size, text});
                }
            }
            y += rowHeight;
        }
        const headers = wrapped(columns);
        const headerLines = Math.max(...headers.map(lines => lines.length));
        function beginTable() {
            startPage();
            if (y + headerLines * lineHeight + 35 >= height - inset)
                throw new TypeError('Connection List column headings do not fit the PDF page.');
            drawCells(headers, 0, headerLines, true);
        }
        beginTable();
        for (const row of rows) {
            const cells = wrapped(row);
            const lines = Math.max(...cells.map(cell => cell.length));
            if(y+lines*lineHeight+10>height-inset&&lines*lineHeight+10<height-inset-58-heading.length*18-headerLines*lineHeight)
                beginTable();
            for (let offset = 0; offset < lines;) {
                if (height - inset - y < lineHeight + 10) beginTable();
                const count = Math.min(lines - offset, Math.floor((height - inset - y - 10) / lineHeight));
                drawCells(cells, offset, count, false);
                offset += count;
            }
        }
        return pdfDocument(pages);
    }

    function arrowSegments(x1, y1, x2, y2) {
        if (x1 === x2 && y1 === y2) return [];
        const angle = Math.atan2(y2 - y1, x2 - x1);
        return [-0.5, 0.5].map(offset => ({kind:'line', x:x2, y:y2,
            x2:x2 - 8 * Math.cos(angle + offset), y2:y2 - 8 * Math.sin(angle + offset)}));
    }

    function clipSegment(item, left, top, right, bottom) {
        const deltaX = item.x2 - item.x, deltaY = item.y2 - item.y;
        const directions = [-deltaX, deltaX, -deltaY, deltaY];
        const distances = [item.x - left, right - item.x, item.y - top, bottom - item.y];
        let start = 0, end = 1;
        for (const [index, direction] of directions.entries()) {
            const distance = distances[index];
            if (!direction) {
                if (distance < 0) return null;
                continue;
            }
            const boundary = distance / direction;
            if (direction < 0) start = Math.max(start, boundary);
            else end = Math.min(end, boundary);
            if (start > end) return null;
        }
        return {...item, x:item.x + deltaX * start, y:item.y + deltaY * start,
            x2:item.x + deltaX * end, y2:item.y + deltaY * end};
    }

    async function diagramPdf({title, nodes, edges, groups = []}) {
        const locations = diagramNodes(nodes), placedNodes = [...locations.values()];
        const width = Math.min(14400,Math.max(landscape[0], ...groups.map(group=>group.x+group.width+60), ...nodes.map(node=>node.x+node.width+160), ...edges.map(edge=>Math.max(...edge.route.map(p=>p[0]))+160)));
        const height = Math.min(14400,Math.max(landscape[1], ...nodes.map(node=>node.y+node.height+220), ...edges.map(edge=>edge.labelY+220)));
        const inset = 30, font = 12, lineHeight = 15, overlap = 43;
        const heading = titleItems(title, width, drawingContext(document.createElement('canvas'), 15));
        const contentTop = 52 + heading.length * 18;
        const pageWidth = width - inset * 2, pageHeight = height - contentTop - inset;
        if (pageHeight <= overlap) throw new TypeError('Topology title does not fit the PDF page.');
        if (!placedNodes.length) return pdfDocument([{width, height, items:heading}]);
        const context = drawingContext(document.createElement('canvas'), font);
        const drawing = [], labels = [];
        const artCanvas = document.createElement('canvas'), equipmentImages = new Map();
        for (const group of groups) {
            const {x,y,width:wide,height:tall,label} = group;
            const right = x + wide, bottom = y + tall;
            for (const [x1,y1,x2,y2] of [[x,y,right,y],[right,y,right,bottom],[right,bottom,x,bottom],[x,bottom,x,y]])
                drawing.push({kind:'line', x:x1, y:y1, x2, y2, dashed:true, stroke:'#6553ac'});
            const lines = [label,...(group.details ?? [])].flatMap(text => wrappedLines(text, context, Math.max(1, wide - 12)));
            for (const [index, text] of lines.entries())
                drawing.push({kind:'text', x:x + 6, y:y + 13 + index * lineHeight, text, size:font,
                    wide:context.measureText(text).width, colour:'#4c3485'});
        }
        for (const edge of edges) {
            const source = locations.get(edge.source), target = locations.get(edge.target);
            if (!source || !target) continue;
            const points = edge.route;
            for (let index = 1; index < points.length; index++) {
                const [x,y] = points[index-1], [x2,y2] = points[index];
                drawing.push({kind:'line', x, y, x2, y2, dashed:wirelessLink(edge) ? 'wireless' : logicalLink(edge),
                    stroke:edge.colour});
                if (edge.directed && index === points.length-1) drawing.push(...arrowSegments(x,y,x2,y2));
            }
            const lines = edge.lines;
            labels.push({kind:'rect', x:edge.labelX-edge.width/2, y:edge.labelY-edge.height/2,
                width:edge.width, height:edge.height, stroke:edge.colour, fill:'#ffffff'});
            for (const [index,text] of lines.entries()) {
                const wide = context.measureText(text).width;
                const x = edge.labelX - wide/2, y = edge.labelY + 4 + (index-(lines.length-1)/2)*lineHeight;
                labels.push({kind:'text', x, y, text, size:font, wide});
            }
        }
        for (const label of labels) drawing.push(label);
        for (const node of placedNodes) {
            const lines = node.lines;
            const artwork = equipmentArtworkBox(node);
            const symbolHeight = node.wireless ? 24 : artwork ? artwork.height + 2 : 0;
            const tall = Math.max(node.height, 10 + lines.length * lineHeight + symbolHeight);
            drawing.push({kind:'rect', x:node.x, y:node.y, width:node.width, height:tall, fill:'#ffffff'});
            if (node.wireless) {
                const left = node.x + (node.width - 24) / 2, top = node.y + 2;
                for (const line of topology.wirelessSymbol())
                    for (const [i, [x, y]] of line.slice(0, -1).entries())
                        drawing.push({kind:'line', x:left + x, y:top + y,
                            x2:left + line[i + 1][0], y2:top + line[i + 1][1]});
            }
            if (artwork) {
                if (!equipmentImages.has(node.artwork)) equipmentImages.set(node.artwork,
                    await rasterEquipmentArtwork(node.artwork, artCanvas));
                const graphic = equipmentImages.get(node.artwork);
                const scale = Math.min(artwork.width / graphic.width, artwork.height / graphic.height);
                const width = graphic.width * scale, height = graphic.height * scale;
                drawing.push({kind:'artwork', x:node.x + artwork.x + (artwork.width - width) / 2,
                    y:node.y + artwork.y + (artwork.height - height) / 2, width, height, graphic});
            }
            for (const [index, text] of lines.entries()) {
                const wide = context.measureText(text).width;
                drawing.push({kind:'text', x:node.x + (node.width - wide)/2,
                    y:node.y + (node.textTop!==undefined?node.textTop+12+index*lineHeight:
                        (tall+symbolHeight)/2+(index-(lines.length-1)/2)*lineHeight+4),
                    text, size:font, wide});
            }
        }
        const left = drawing.reduce((edge, item) => Math.min(edge, item.x - 4, (item.x2 ?? item.x) - 4), Infinity);
        const top = drawing.reduce((edge, item) => Math.min(edge, item.y - font - 4, (item.y2 ?? item.y) - 4), Infinity);
        const right = drawing.reduce((edge, item) => Math.max(edge, item.x + (item.width ?? item.wide ?? 0) + 4,
            (item.x2 ?? item.x) + 4), -Infinity);
        const bottom = drawing.reduce((edge, item) => Math.max(edge, item.y + (item.height ?? 0) + 4,
            (item.y2 ?? item.y) + 4), -Infinity);
        const columns = Math.max(1, Math.ceil((right - left - overlap) / (pageWidth - overlap)));
        const rows = Math.max(1, Math.ceil((bottom - top - overlap) / (pageHeight - overlap)));
        if (columns * rows > 250) throw new TypeError('Use a narrower Topology filter to export this diagram as PDF.');
        const pages = [];
        for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
            const pageLeft = left + column * (pageWidth - overlap), pageTop = top + row * (pageHeight - overlap);
            const pageRight = pageLeft + pageWidth, pageBottom = pageTop + pageHeight;
            const items = [...heading];
            for (const item of drawing) {
                const x = value => value - pageLeft + inset;
                const y = value => value - pageTop + contentTop;
                if (item.kind === 'line') {
                    const segment = clipSegment(item, pageLeft, pageTop, pageRight, pageBottom);
                    if (segment) items.push({...segment, x:x(segment.x), y:y(segment.y), x2:x(segment.x2), y2:y(segment.y2)});
                } else if (item.kind === 'rect' || item.kind === 'artwork') {
                    const rectLeft = Math.max(pageLeft, item.x), rectTop = Math.max(pageTop, item.y);
                    const rectRight = Math.min(pageRight, item.x + item.width), rectBottom = Math.min(pageBottom, item.y + item.height);
                    if (rectLeft < rectRight && rectTop < rectBottom) {
                        const clipped = {x:x(rectLeft), y:y(rectTop), width:rectRight - rectLeft, height:rectBottom - rectTop};
                        items.push(item.kind === 'artwork' ? {...item, x:x(item.x), y:y(item.y), clip:clipped} :
                            {...item, ...clipped});
                    }
                } else if (item.x < pageRight && item.x + item.wide > pageLeft &&
                        item.y >= pageTop + font && item.y + 3 <= pageBottom) {
                    // Move a label away from the tile boundary rather than cutting it in half.
                    items.push({...item, x:Math.max(inset + 2, Math.min(x(item.x), width - inset - item.wide - 2)),
                        y:y(item.y)});
                }
            }
            if (items.length > heading.length)
                pages.push({width, height, items});
        }
        return pdfDocument(pages.length ? pages : [{width, height, items:heading}]);
    }

    function localDownload(blob, fileStem, extension) {
        const safe = exportText(fileStem).trim().replace(/[^\p{L}\p{N} _-]/gu, '-').slice(0, 100).trim() || 'caffoot-lite';
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = safe + '.' + extension;
        document.body.append(anchor);
        try { anchor.click(); }
        finally {
            anchor.remove();
            setTimeout(() => URL.revokeObjectURL(url), 30000);
        }
    }

    async function downloadDiagram(format, projection, fileStem = 'caffoot-topology') {
        if (format === 'pdf') localDownload(await diagramPdf(projection), fileStem, 'pdf');
        else if (format === 'excalidraw') localDownload(new Blob([excalidrawDiagram(projection)],
            {type:'application/vnd.excalidraw+json'}), fileStem, 'excalidraw');
        else if (format === 'drawio') localDownload(new Blob([drawioDiagram(projection)], {type:'application/xml'}), fileStem, 'drawio');
        else throw new TypeError('Unsupported diagram export format.');
    }

    function downloadConnectionList(format, {title, columns, rows}, fileStem = 'caffoot-connections') {
        if (!Array.isArray(columns) || !columns.length || !Array.isArray(rows) ||
                rows.some(row => !Array.isArray(row) || row.length !== columns.length))
            throw new TypeError('Invalid Connection List export data.');
        if (format === 'pdf') localDownload(listPdf(title, columns, rows), fileStem, 'pdf');
        else if (format === 'csv') localDownload(new Blob([listCsv(columns, rows)], {type:'text/csv;charset=utf-8'}), fileStem, 'csv');
        else if (format === 'txt') localDownload(new Blob([listText(title, columns, rows)], {type:'text/plain;charset=utf-8'}), fileStem, 'txt');
        else throw new TypeError('Unsupported Connection List export format.');
    }

    function downloadPdfPages({pages}, fileStem = 'caffoot-rack') {
        localDownload(pdfDocument(pages.map(page => ({width:portrait[0], height:portrait[1], ...page}))), fileStem, 'pdf');
    }

    // Keep the same descending U rows, face capacity and side-rail list as the former print document.
    function downloadRack({name, location, height, exportedAt, faces, availabilityNote}, fileStem) {
        const [width, pageHeight] = portrait, margin = 38, maxY = pageHeight - margin;
        const canvas = document.createElement('canvas');
        const pages = [];
        for (const {face, occupied, available, percent, rows, rails} of faces) {
            let items, y;
            function startPage() {
                items = [];
                pages.push({items});
                y = margin;
                writeLines(name, 17, 21);
                writeLines([location, exportText(height) + 'U', 'Exported ' + exportedAt].filter(Boolean).join(' · '), 10, 15);
                writeLines(face + ' Elevation', 14, 19);
                writeLines(occupied + 'U occupied · ' + available + 'U available · ' + percent + '% utilised', 10, 14);
                if (availabilityNote) writeLines(availabilityNote, 10, 14);
                y += 8;
            }
            function writeLines(text, size, lineHeight) {
                for (const line of wrappedLines(text, drawingContext(canvas, size), width - 2 * margin)) {
                    items.push({kind: 'text', x: margin, y, text: line, size});
                    y += lineHeight;
                }
            }
            startPage();
            for (const {unit, kind, name: label} of rows) {
                const lines = wrappedLines(label, drawingContext(canvas, 10), width - 2 * margin - 64);
                const rowHeight = Math.max(19, lines.length * 12 + 6);
                if (y + rowHeight > maxY) startPage();
                const fill = kind === 'device' ? '#14532d' : kind === 'accessory' ? '#334155' : '#f1f5f9';
                items.push({kind: 'rect', x: margin, y, width: 45, height: rowHeight, fill: '#1e293b'});
                items.push({kind: 'rect', x: margin + 45, y, width: width - 2 * margin - 45, height: rowHeight, fill, stroke: '#94a3b8'});
                items.push({kind: 'text', x: margin + 10, y: y + 13, text: 'U' + unit, size: 10, colour: '#ffffff'});
                for (const [index, text] of lines.entries())
                    items.push({kind: 'text', x: margin + 55, y: y + 13 + 12 * index, text, size: 10,
                        colour: kind === 'empty' ? '#0f172a' : '#ffffff', background: fill});
                y += rowHeight;
            }
            function railHeading() {
                y += 15;
                writeLines('Vertical Accessories', 12, 17);
            }
            if (y + 48 > maxY) startPage();
            railHeading();
            if (!rails.length) writeLines('None fitted', 10, 14);
            for (const {name: label, side, start, end} of rails) {
                const details = label + ' · ' + side + ' side · U' + start + '–U' + end;
                const lines = wrappedLines(details, drawingContext(canvas, 10), width - 2 * margin);
                if (y + lines.length * 14 > maxY) { startPage(); railHeading(); }
                writeLines(details, 10, 14);
            }
        }
        downloadPdfPages({pages}, fileStem);
    }

    window.caffootTopologyExports = Object.freeze({downloadDiagram, downloadConnectionList, downloadRack, wrappedLines});
})();
