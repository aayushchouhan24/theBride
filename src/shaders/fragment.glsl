varying vec2 vUv;
varying vec3 Position;
uniform sampler2D posterTexture;
uniform sampler2D photoTexture;
uniform sampler2D logoTexture;
uniform float progress;

uniform bool showBorder;
uniform vec3 borderColor;
uniform float windowWidth;
uniform float aspectRatio;

vec4 fromLinear(vec4 linearRGB)
{
    bvec4 cutoff=lessThan(linearRGB,vec4(.0031308));
    vec4 higher=vec4(1.055)*pow(linearRGB,vec4(1./2.4))-vec4(.055);
    vec4 lower=linearRGB*vec4(12.92);
    
    return mix(higher,lower,cutoff);
}

vec4 toLinear(vec4 sRGB)
{
    bvec4 cutoff=lessThan(sRGB,vec4(.04045));
    vec4 higher=pow((sRGB+vec4(.055))/vec4(1.055),vec4(2.4));
    vec4 lower=sRGB/vec4(12.92);
    
    return mix(higher,lower,cutoff);
}

void main(){
    vec2 uv=vUv;
    
    float posterAspectRatio=1.333;
    float md=1024.;
    float sm=768.;
    
    bool condition=aspectRatio<.75||(windowWidth<sm&&aspectRatio<1.);
    
    float windowHeight=windowWidth/aspectRatio;
    
    float posterWidth=windowWidth;
    float textureScaleFactor=1.;
    
    if(condition){
        posterWidth=windowHeight*.75;
        
        textureScaleFactor=aspectRatio;
    }
    
    vec2 logoUv=uv;
    
    float xCenter=.5;
    
    float offsetYinPixel=mix(0.,-32.,progress);
    float pY=offsetYinPixel/(posterWidth*posterAspectRatio);
    float yCenter=1.-pY;
    float logoWidth=posterWidth>md?200.:137.;
    logoWidth=mix(posterWidth/120.,logoWidth,progress);
    
    vec2 logoSize=vec2(logoWidth/posterWidth,(logoWidth/posterWidth/posterAspectRatio)/1.05);
    
    logoSize.x=mix(.1,logoSize.x,progress);
    logoSize.y=mix(.1/posterAspectRatio,logoSize.y,progress);
    
    logoUv.x=(logoUv.x-xCenter)/logoSize.x+xCenter;
    logoUv.y=(logoUv.y-yCenter)/logoSize.y+yCenter;
    
    vec4 logo=texture2D(logoTexture,logoUv);
    
    vec2 ppUv=uv;
    if(condition){
        ppUv.x=(ppUv.x-.5)/textureScaleFactor*.75+.5;
        
        float pY=1.;
        
        ppUv.y=(ppUv.y-pY)/textureScaleFactor*.75+pY;
        
        ppUv.y+=40./(windowWidth*posterAspectRatio);
        
    }else{
        float posterSize=posterWidth>md?1000.:500.;
        ppUv.x=(ppUv.x-xCenter)/(posterSize/posterWidth)+xCenter;
        
        ppUv.y=(ppUv.y-1.)/(posterSize/posterWidth)+1.;
        ppUv.y+=.02;
    }
    ppUv.x=mix(uv.x,ppUv.x,progress);
    ppUv.y=mix(uv.y,ppUv.y,progress);
    
    vec4 poster=texture2D(posterTexture,ppUv);
    
    poster=mix(poster,fromLinear(vec4(borderColor.r,borderColor.g,borderColor.b,1.)),logo.a);
    
    vec2 pUv=uv;
    pUv.y*=1.333;
    
    float edge=.05;
    edge-=progress*edge;
    
    pUv/=1.-edge*2.;
    pUv.x-=edge;
    pUv.y-=edge-(progress*.05*1.5);
    
    if(condition){
        float pUvY=(ppUv.y-1.)*aspectRatio*1.75+1.;
        pUvY+=aspectRatio/2.;
        pUvY+=40./(posterWidth*posterAspectRatio);
        pUv.y=mix(pUv.y,pUvY,progress);
        
        pUv.y/=1.333;
        
    }else{
        float _pUvY=pUv.y;
        
        _pUvY+=.25;
        
        _pUvY/=1.333;
        
        _pUvY-=.25;
        _pUvY+=(posterWidth>md?350.:175.)/(posterWidth);
        
        pUv.y=mix(pUv.y/1.333,_pUvY-.1,progress);
    }
    
    pUv.x-=.5;
    
    if(condition){
        pUv*=mix(1.,1.333,progress);
    }else{
        
    }
    pUv.x+=.5;
    
    pUv.y+=mix(.2,0.,progress);
    
    vec4 photo=texture2D(photoTexture,pUv);
    
    float a=0.;
    float ofY=condition?0.:.1;
    
    if(pUv.x>edge&&pUv.x<1.-edge&&pUv.y>(edge*1.4+mix(.18,0.,progress))&&pUv.y<(1.-edge-mix(.025,ofY,progress))){
        a=1.;
    }
    
    poster=mix(poster,photo,a);
    
    vec4 fin=vec4(poster.r,poster.g,poster.b,poster.a);
    
    if(gl_FrontFacing){
        gl_FragColor=fin;
    }else{
        gl_FragColor=mix(vec4(vec3(.95),poster.a),fin,.01);
    }
    
}